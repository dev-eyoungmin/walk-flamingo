import ExpoModulesCore
import GameKit

/// Game Center sign-in, score submission and the system leaderboard UI.
/// All GameKit state is touched on the main queue only.
public class GameCenterModule: Module {
  /// The authenticate handler is installed once per launch; GameKit calls it again later on its own.
  private var handlerInstalled = false
  /// authenticate() calls waiting for the handler to report a result.
  private var waiting: [Promise] = []
  /// A sign-in sheet GameKit handed over while nothing could present it; shown on the next authenticate().
  private var pendingSignIn: UIViewController?
  private let dismisser = GameCenterDismisser()

  public func definition() -> ModuleDefinition {
    Name("GameCenter")

    AsyncFunction("authenticate") { (promise: Promise) in
      self.authenticate(promise)
    }.runOnQueue(.main)

    Function("isAuthenticated") { () -> Bool in
      GKLocalPlayer.local.isAuthenticated
    }

    AsyncFunction("submitScore") { (leaderboardId: String, value: Int, promise: Promise) in
      guard GKLocalPlayer.local.isAuthenticated else {
        promise.reject("ERR_GC_SIGNED_OUT", "The local player is not signed in to Game Center")
        return
      }
      GKLeaderboard.submitScore(value, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [leaderboardId]) { error in
        if let error {
          promise.reject("ERR_GC_SUBMIT", error.localizedDescription)
        } else {
          promise.resolve(nil)
        }
      }
    }

    AsyncFunction("showLeaderboard") { (leaderboardId: String?, promise: Promise) in
      let controller: GKGameCenterViewController
      if let leaderboardId {
        controller = GKGameCenterViewController(leaderboardID: leaderboardId, playerScope: .global, timeScope: .allTime)
      } else {
        controller = GKGameCenterViewController(state: .leaderboards)
      }
      controller.gameCenterDelegate = self.dismisser
      guard self.present(controller) else {
        promise.reject("ERR_GC_NO_VIEW_CONTROLLER", "Nothing to present the leaderboard from")
        return
      }
      promise.resolve(nil)
    }.runOnQueue(.main)
  }

  private func authenticate(_ promise: Promise) {
    let player = GKLocalPlayer.local
    if !handlerInstalled {
      handlerInstalled = true
      waiting.append(promise)
      player.authenticateHandler = { [weak self] viewController, _ in
        DispatchQueue.main.async {
          self?.handleAuthentication(viewController)
        }
      }
      return
    }
    // A sign-in is already in progress: answer together with it
    if !waiting.isEmpty {
      waiting.append(promise)
      return
    }
    if !player.isAuthenticated, let sheet = pendingSignIn, present(sheet) {
      pendingSignIn = nil
      waiting.append(promise)
      return
    }
    promise.resolve(player.isAuthenticated)
  }

  /// GameKit may call the handler any number of times (sheet shown, sheet closed, app foregrounded).
  /// Each waiting promise is settled exactly once; calls with nobody waiting only update state.
  private func handleAuthentication(_ viewController: UIViewController?) {
    if let viewController {
      if present(viewController) {
        // The handler runs again once the player signs in or closes the sheet
        pendingSignIn = nil
        return
      }
      pendingSignIn = viewController
    } else {
      pendingSignIn = nil
    }
    let authenticated = GKLocalPlayer.local.isAuthenticated
    let settled = waiting
    waiting.removeAll()
    settled.forEach { $0.resolve(authenticated) }
  }

  @discardableResult
  private func present(_ controller: UIViewController) -> Bool {
    guard controller.presentingViewController == nil,
          let presenter = appContext?.utilities?.currentViewController() else {
      return false
    }
    presenter.present(controller, animated: true)
    return true
  }
}

/// GKGameCenterViewController needs an NSObject delegate to close itself.
private final class GameCenterDismisser: NSObject, GKGameCenterControllerDelegate {
  func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
    gameCenterViewController.dismiss(animated: true)
  }
}
