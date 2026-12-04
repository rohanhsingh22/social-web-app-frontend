export function sectionScroller(section: HTMLElement | null) {
  return window.matchMedia("(min-width: 64rem)").matches
    ? section
    : document.getElementById("workspace-content");
}
