// The "Pictures beside the chat" part of the options page.

const stickerEditor = document.getElementById("sticker-editor");
const stickerPreview = document.getElementById("sticker-preview");
const stickerStatus = document.getElementById("sticker-status");
const maxStickerBytes = 12 * 1024 * 1024;

// The chosen file as text, before `cleanPicture` makes the copy that is stored.
let stickerData = null;
// The id the chosen file was saved under, once it has been, so that putting the
// same picture on the page more than once saves it only once.
let stickerId = null;

document.getElementById("sticker-file").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) {
        return;
    }
    if (!pictureTypes.includes(file.type)) {
        stickerStatus.textContent = "Only PNG, JPEG, GIF, WebP or AVIF pictures can be added.";
        return;
    }
    if (file.size > maxStickerBytes) {
        stickerStatus.textContent = "That file is over 12 MB. Choose a smaller one.";
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        stickerData = reader.result;
        stickerId = null;
        stickerPreview.src = stickerData;
        stickerEditor.hidden = false;
        stickerStatus.textContent = "";
    };
    reader.onerror = () => {
        stickerStatus.textContent = "That file could not be read.";
    };
    reader.readAsDataURL(file);
});

stickerPreview.addEventListener("error", () => {
    stickerEditor.hidden = true;
    stickerData = null;
    stickerStatus.textContent = "That file could not be opened as an image.";
});

// A small still copy of the picture, for the editor's library.
function stickerThumbnail() {
    const small = document.createElement("canvas");
    const shrink = 96 / Math.max(stickerPreview.naturalWidth, stickerPreview.naturalHeight);
    small.width = Math.max(1, Math.round(stickerPreview.naturalWidth * shrink));
    small.height = Math.max(1, Math.round(stickerPreview.naturalHeight * shrink));
    small.getContext("2d").drawImage(stickerPreview, 0, 0, small.width, small.height);
    return small.toDataURL("image/png");
}

// Keep the picture, and put it on one side of the chat ("left" or "right"), in
// front of any pictures that are there already.
async function saveSticker(side) {
    const saved = await readSettings();
    // The picture may have been removed in the editor since this page kept it.
    const kept = saved.stickers.some((sticker) => sticker.id === stickerId);
    const id = kept ? stickerId : newId();
    const change = {};
    const placed = placedWith(saved.placed, id, side);
    if (placed) {
        change.placed = placed;
        change.enabled = true;
    }

    try {
        if (!kept) {
            change[stickerKey(id)] = cleanPicture(stickerPreview, stickerData, largestSidePicture);
            change.stickers = [...saved.stickers, { id: id, thumb: stickerThumbnail() }];
        }
        await chrome.storage.local.set(change);
        stickerId = id;
        stickerStatus.textContent = placed
            ? "Saved, and added on the " + side + ". Move and resize it in the editor, which the toolbar icon opens."
            : "Saved to your side pictures, but not put on the page: there are already " + mostPlaced +
                " pictures beside the chat, which is the most there can be. Take one off in the editor first.";
    } catch (error) {
        stickerStatus.textContent = "Could not save: " + error.message;
    }
}

// One save at a time. Two at once would each read the lists before the other had
// written them, and the second would write over the first.
const sideButtons = ["left", "right"].map((side) => document.getElementById("sticker-" + side));
for (const button of sideButtons) {
    button.addEventListener("click", async () => {
        sideButtons.forEach((each) => { each.disabled = true; });
        await saveSticker(button.id.slice("sticker-".length));
        sideButtons.forEach((each) => { each.disabled = false; });
    });
}

// A link to this page ending in #sides comes straight to this part.
if (location.hash === "#sides") {
    document.getElementById("sides").scrollIntoView();
}
