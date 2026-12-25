// Links into the code. A preview links to its own commit, so the lines are really there.
const COMMIT = import.meta.env.REACT_APP_COMMIT || "main";
export const REPO = "https://github.com/Yash-TheCODER/O-1-Academy-X";
export const sourceUrl = (path) => `${REPO}/blob/${COMMIT}/${path}`;
