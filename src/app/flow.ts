/** Which screen is shown, apart from everything drawn on it. */
export type Flow =
  | { readonly screen: "start" }
  | { readonly screen: "match"; readonly confirmingLeave: boolean }
  | { readonly screen: "result" };

export type FlowAction = "start" | "askToLeave" | "stay" | "leave" | "finish" | "rematch";

export function nextFlow(flow: Flow, action: FlowAction): Flow {
  switch (flow.screen) {
    case "start":
      return action === "start" ? { screen: "match", confirmingLeave: false } : flow;
    case "match":
      if (action === "askToLeave") return { screen: "match", confirmingLeave: true };
      if (action === "stay") return { screen: "match", confirmingLeave: false };
      if (action === "leave" && flow.confirmingLeave) return { screen: "start" };
      return action === "finish" ? { screen: "result" } : flow;
    case "result":
      if (action === "rematch") return { screen: "match", confirmingLeave: false };
      return action === "leave" ? { screen: "start" } : flow;
  }
}
