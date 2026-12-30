// How far iOS has slid the page up under the on-screen keyboard. Safari
// reports the slide in one of two ways (both measured on an iPhone, iOS 27):
//   keyboard up       scrollY 189, and pinned things measure 189 too high
//   keyboard closing  scrollY 0, and pinned things still measure 0
// `fixedTop` is where something pinned to top: 0 measures. Taking it off
// counts the slide once either way; adding visualViewport.offsetTop to it
// counts it twice in the first case.
export const keyboardSlide = ({ pageTop, scrollY, fixedTop }) => Math.max(0, Math.round(pageTop - scrollY - fixedTop))
