# Changelog

## 0.2.5

- Keep the automatic quote-listening workflow: `Cmd+'` still toggles quote listening instead of becoming a one-shot formatting command.
- Avoid double wrapping when the clipboard already contains this extension's quote format.
- Handle automatic clipboard write failures without uncaught errors or polluted watcher state.
- Make the listening state more visible with a warning-colored status bar item and clearer privacy copy.
- Expand regression coverage from 31 to 34 tests.

## 0.2.4

- First usable release.
- Adds manual quote formatting and automatic clipboard listening.
- Includes focus gate, self-write loop prevention, and "copy before enabling" support.
