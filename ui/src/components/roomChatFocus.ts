export function isRoomChatFocused() {
  return document.activeElement?.hasAttribute('data-room-chat-input') === true
}

export function showRoomDialog(dialog: HTMLDialogElement, preserveChatFocus: boolean) {
  if (preserveChatFocus && isRoomChatFocused()) {
    // Adding the open attribute lets the prompt appear without moving focus or making chat inert.
    dialog.setAttribute('open', '')
  } else {
    dialog.showModal()
  }
}
