// Older browsers don't expose navigation.currentEntry.index. Number the app's
// entries before the router starts so a cancelled traversal can be reversed.
if (!("navigation" in window)) {
  if (history.state?.pilotHistoryIndex == null)
    history.replaceState({ ...history.state, pilotHistoryIndex: 0 }, "");
  const push = history.pushState.bind(history);
  const replace = history.replaceState.bind(history);
  history.pushState = (state, title, url) =>
    push(
      {
        ...state,
        pilotHistoryIndex: (history.state?.pilotHistoryIndex ?? 0) + 1,
      },
      title,
      url,
    );
  history.replaceState = (state, title, url) =>
    replace(
      { ...state, pilotHistoryIndex: history.state?.pilotHistoryIndex ?? 0 },
      title,
      url,
    );
}
