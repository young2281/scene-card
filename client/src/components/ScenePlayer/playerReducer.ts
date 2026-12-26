export type PlayerState =
  | { status: "준비중" }
  | { status: "준비완료" }
  | { status: "에러"; message: string };

export type PlayerAction =
  | { type: "준비완료 신호" }
  | { type: "에러 신호"; message: string }
  | { type: "준비중 신호" };

export function playerReducer(
  now: PlayerState,
  action: PlayerAction,
): PlayerState {
  if (action.type === "준비완료 신호" && now.status === "준비중") {
    return { status: "준비완료" };
  } else if (action.type === "에러 신호") {
    return { status: "에러", message: action.message };
  } else if (action.type === "준비중 신호") {
    return { status: "준비중" };
  } else {
    return now;
  }
}
