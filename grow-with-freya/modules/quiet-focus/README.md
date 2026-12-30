# Quiet focus

iPadOS has a focus system: it is what the Tab and arrow keys of a hardware keyboard move around the screen.
Whenever a screen changes, it searches every view drawn for something to put the focus on, keyboard or not. On
an iPad Pro that search took 45 to 75 ms at each page slide, voyage and page turn, long enough to see.

At launch on an iPad, `QuietFocusSubscriber` gives React Native's root view (`RCTSurfaceHostingView`) its own
answer to `focusItemContainer`: nothing, so there is nothing to search, until Tab or an arrow key is pressed.
From then on it answers as it would have, until the keyboard is unplugged or the app goes to the background.

- **Asking whether a keyboard is there is not enough.** An iPad Pro with none in use still reported a "Generic
  Keyboard", so the rule waits for a key that moves the focus.
- **It is not a view.** A wrapper in the React tree is a layer of its own, which put the opening book in front
  of the reader, and it missed what the root providers draw (the story card, the owl). Nothing in JavaScript
  uses this module.
- **If React Native renames its root view, or answers for itself,** the rule is not installed and the app
  behaves as it did before.

VoiceOver and Switch Control use the accessibility tree, not the focus system, and are not affected. React
Native modals are shown outside the root view and are searched as before.

Not tried yet with a keyboard in use: the press that wakes it may do nothing else, so the focus may only show
from the second press.

There are no unit tests: check a change to it on an iPad, with and without a keyboard, and with `tools/perf`.
