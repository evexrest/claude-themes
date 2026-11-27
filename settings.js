// Shared by content.js, editor.js and options.js.

// Keep this the same as "version" in manifest.json. The editor compares the two to
// tell whether Chrome is still running an older copy of the extension.
const filesVersion = "0.21.3";

// The kinds of picture the extension takes. SVG is left out on purpose: an SVG file
// can carry a script, and a picture shown on claude.ai is served as claude.ai's own.
const pictureTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];

// The most a stored picture may be, as text. A theme file is refused a picture over
// these, so nothing is kept that could not be saved to one and loaded again.
const largestPicture = 36 * 1024 * 1024;
const largestSidePicture = 17 * 1024 * 1024;

// Whether a picture, as text, really is a GIF: by its first bytes, not by its name,
// so that a photo called .gif is not kept whole as if it were one.
function isGif(data) {
    return data.startsWith("data:image/gif;base64,R0lGOD");
}

// A picture as it is kept, at most `most` long as text. A GIF stays exactly as the file
// was, so that it keeps moving (see `isGif`). Anything else is drawn again at full size,
// which leaves behind what a camera writes into a photo, such as where and when it was
// taken. A JPEG stays a JPEG and a PNG a PNG; anything else becomes WebP, which keeps
// see-through parts. A copy too large to go in a theme file is made again smaller.
function cleanPicture(picture, data, most) {
    if (isGif(data)) {
        return data;
    }
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    canvas.getContext("2d").drawImage(picture, 0, 0);
    const kind = data.startsWith("data:image/jpeg;") ? "image/jpeg" : data.startsWith("data:image/png;") ? "image/png" : "image/webp";
    let clean = canvas.toDataURL(kind, 0.92);
    if (clean.length > most) {
        clean = canvas.toDataURL(kind === "image/jpeg" ? "image/jpeg" : "image/webp", 0.8);
    }
    if (!clean.startsWith("data:image/") || clean.length > most) {
        throw new Error("That picture is too large to keep. Choose a smaller one.");
    }
    return clean;
}

const defaults = {
    enabled: true,
    // The background is a preset, one of the saved images when `preset` is null,
    // or Claude's own background when `preset` is "none".
    preset: "dusk",
    imageId: null,
    // The saved images, as a list of { id, thumb, animated }. `thumb` is a small still
    // copy for the editor and `animated` is true for a GIF. Each full-size picture is
    // stored separately, under imageKey(id).
    images: [],
    opacity: 0.5,
    // How a saved image is laid out on the main page. Null is automatic: a picture
    // that is wider than it is tall is stretched to the exact size of the space it
    // is in (the chat window, or the whole window when the sidebar is joined to
    // it), and any other fills the page (see `stretches`). A number sets a zoom by
    // hand and keeps the picture's own proportions: 0 shows the whole picture, 1
    // fills the page with it, cutting off what does not fit, and above 1 it is that
    // many times bigger. The presets are plain colour washes and are not affected.
    imageZoom: null,
    // How far the main picture has been dragged from where its layout puts it, as a
    // share of the width and of the height of its space. 0 is not at all.
    imageShiftX: 0,
    imageShiftY: 0,
    panelOpacity: 0.6,
    // The sidebar is "joined" to the main background, has a picture of its "own"
    // (a preset, or one of the saved images when `sidebarPreset` is null), or is
    // "plain": Claude's own sidebar, with nothing behind it.
    sidebarMode: "joined",
    sidebarPreset: "graphite",
    sidebarImageId: null,
    sidebarOpacity: 0.8,
    // The same for the sidebar's own picture, which fills the sidebar unless it is set.
    sidebarZoom: 1,
    // How far the sidebar's own picture has been dragged, as a share of the sidebar's
    // width and height.
    sidebarShiftX: 0,
    sidebarShiftY: 0,
    frameLayout: "separate",
    frameSidebar: "none",
    frameMain: "none",
    frameAll: "none",
    // Thickness: `frameWidth` for the chat window or the whole window,
    // `frameSidebarWidth` for the sidebar.
    frameWidth: 14,
    frameSidebarWidth: 14,
    frameImage: null,
    frameSlice: null,
    // Pictures in the empty space beside the chat. `stickers` is the list of saved
    // ones, as { id, thumb }; each file is stored separately, under stickerKey(id).
    stickers: [],
    // The ones that are on the page, from the back to the front: where two overlap,
    // the one later in the list is drawn over the other. Each is
    // { key, id, side, width, across, position, opacity }. `key` is this placed
    // picture's own name, and `id` the saved picture it shows; one saved picture can
    // be placed more than once. `side` is "left" or "right": the empty space beside
    // the chat that it is in. `width` is how wide it is, as a share of that space
    // from 0.05 to 1, and `across` is where it sits across what is left of the space:
    // 0 at the window's edge, 1 against the chat, 0.5 in the middle. They are shares
    // because that space is far narrower on a small screen than on a big one, and a
    // picture kept this way cannot be over the chat on either. `position` is its
    // height on the page from 0 (the top) to 100 (the bottom) and `opacity` how solid
    // it is, up to 1. One saved by 0.20.0 or 0.20.1 has a `size` and a `shift` in
    // pixels in place of the two shares: see inShares.
    placed: [],
    // Chat text. A null colour and the "default" font leave Claude's own alone.
    // `codeColor` is for the words Claude marks like `this`, normally crimson.
    textColor: null,
    codeColor: null,
    font: "default",
    fontCustom: "",
    // The sidebar's text, set separately from the chat's.
    sidebarTextColor: null,
    sidebarFont: "default",
    sidebarFontCustom: ""
};

// Whether a main-page picture is stretched to its space when no zoom has been
// set: a landscape picture is. An upright or square one would be pulled badly out
// of shape, so it fills the page instead.
function stretches(width, height) {
    return width > height;
}

// Where one saved image's full-size picture is kept.
function imageKey(id) {
    return "image-" + id;
}

// Where one side picture's file is kept.
function stickerKey(id) {
    return "sticker-" + id;
}

// A new id, different from every one made before it: the time, then a count, so
// that two made in the same instant still differ.
let idsMade = 0;
function newId() {
    return Date.now().toString(36) + (idsMade++).toString(36);
}

// The most pictures there can be beside the chat at once.
const mostPlaced = 20;

// What a picture is given when it is first placed, and the least and the most each
// of its numbers may be. The editor's sliders, a drag on the page and a theme file
// all keep to these.
const placedStart = { width: 0.8, across: 0.5, position: 85, opacity: 1 };
const placedLimits = { width: [0.05, 1], across: [0, 1], position: [0, 100], opacity: [0.1, 1] };

// The same for a picture as 0.20.0 and 0.20.1 saved it. `size` was its width and
// `shift` how far it had been dragged sideways from the middle of the empty space,
// both in pixels, so it could be wider than that space on a smaller screen and lie
// over the chat. Storage and theme files can still hold these, and the settings
// from before 0.20.0 are read as them (see placedFromOld). Nothing else makes one.
const earlierStart = { size: 180, position: 85, opacity: 1, shift: 0 };
const earlierLimits = { size: [60, 800], position: [0, 100], opacity: [0.1, 1], shift: [-10000, 10000] };

// Space kept clear around a side picture, and the least room worth using.
const stickerGap = 12;
const stickerSmallest = 48;

// The empty space on each side of the chat, which is where the side pictures go:
// from the edge of the chat window to the column the messages sit in, less a gap
// at each end. `pane` and `column` are those two as boxes, each with a `left` and
// a `width`, or null when the page has none. Each side comes back as
// { left, width }, in pixels across the page, or as null where there is too little
// space to show a picture in.
function spaceBeside(pane, column) {
    const between = (from, to) => {
        const width = to - from - stickerGap * 2;
        return width < stickerSmallest ? null : { left: from + stickerGap, width: width };
    };
    if (!pane || !column || !(column.width > 0)) {
        return { left: null, right: null };
    }
    return {
        left: between(pane.left, column.left),
        right: between(column.left + column.width, pane.left + pane.width)
    };
}

// A placed picture with its width and its place as shares of the empty space on
// its side, which is `room` pixels wide. One that is kept that way already comes
// back as it is. One saved by 0.20.0 or 0.20.1 is worked out from its pixels: as
// wide as it was, up to the whole space, and where that version drew it, which was
// in the middle of what was left of the space and then `shift` to the right. So in
// a space it fitted in, it looks as it did, and in a narrower one it fills the
// space and stops there.
//
// `widest` is for the page, which draws a picture narrower than its width when the
// window is too short for it at that width: what is left of the space is then
// counted from the width it is drawn at. Its width is not held to the least a
// slider allows: those versions' least was 60 pixels whatever the space, which is
// the slider's least, a twentieth, of the 1200 pixels beside a chat on a very
// wide monitor, and under it on a wider one still.
function inShares(item, room, widest = Infinity) {
    if (!("size" in item)) {
        return item;
    }
    const width = Math.min(1, item.size / room);
    const spare = room - Math.min(width * room, widest);
    const fromTheEdge = spare / 2 + (item.side === "left" ? item.shift : -item.shift);
    return {
        key: item.key,
        id: item.id,
        side: item.side,
        width: width,
        across: spare > 0 ? Math.min(1, Math.max(0, fromTheEdge / spare)) : placedStart.across,
        position: item.position,
        opacity: item.opacity
    };
}

// The list with one more picture, put on one side in front of all the others, or
// null when there is no room for another. Where that side has pictures already, it
// starts a little higher than the one in front of them, so that it is not hidden
// exactly behind it.
function placedWith(list, id, side) {
    if (list.length >= mostPlaced) {
        return null;
    }
    const front = list.findLast((item) => item.side === side);
    // 12 higher. From the top it goes round to the bottom.
    const position = front ? (front.position + 100 - 12) % 100 : placedStart.position;
    return [...list, { key: newId(), id: id, side: side, ...placedStart, position: position }];
}

// Before 0.20.0 each side had one picture, kept in settings of its own:
// `stickerLeft` and `stickerRight` held the two ids, each side had a Size, a
// Position, an Opacity and a Shift, and where one of those had never been set, a
// value shared by both sides stood in for it. These are those settings' names.
const oldSideSettings = [
    "stickerLeft", "stickerLeftSize", "stickerLeftPosition", "stickerLeftOpacity", "stickerLeftShift",
    "stickerRight", "stickerRightSize", "stickerRightPosition", "stickerRightOpacity", "stickerRightShift",
    "stickerSize", "stickerPosition", "stickerOpacity", "stickerShift"
];

// Those settings as the list 0.20.0 would have made of them: the left picture, then
// the right, each with its size and shift in pixels (see inShares). Null when they
// say nothing about either side's picture.
function placedFromOld(kept) {
    if (!("stickerLeft" in kept || "stickerRight" in kept)) {
        return null;
    }
    const placed = [];
    for (const side of ["Left", "Right"]) {
        const item = { key: side.toLowerCase(), id: kept["sticker" + side], side: side.toLowerCase() };
        for (const what of ["Size", "Position", "Opacity", "Shift"]) {
            const name = what.toLowerCase();
            item[name] = kept["sticker" + side + what] ?? kept["sticker" + what] ?? earlierStart[name];
        }
        if (item.id) {
            placed.push(item);
        }
    }
    return placed;
}

// The saved settings, with the default for any that has never been saved. Every
// page reads them through here, because this is the one place that still knows the
// old settings: until a list of placed pictures has been saved, the list is made
// from them. Nothing is written. The list is saved the first time it changes.
async function readSettings() {
    const kept = await chrome.storage.local.get([...Object.keys(defaults), ...oldSideSettings]);
    const settings = {};
    for (const key of Object.keys(defaults)) {
        settings[key] = key in kept ? kept[key] : defaults[key];
    }
    if (!("placed" in kept)) {
        // A picture that has since been removed from the saved ones is not carried over.
        settings.placed = (placedFromOld(kept) || defaults.placed)
            .filter((item) => settings.stickers.some((sticker) => sticker.id === item.id));
    }
    return settings;
}

// Fonts that are already on most computers, so nothing has to be downloaded.
const fonts = [
    { id: "default", name: "Claude's own", family: null },
    { id: "sans", name: "Clean sans", family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
    { id: "serif", name: "Book serif", family: 'Georgia, "Times New Roman", serif' },
    { id: "rounded", name: "Rounded", family: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif' },
    { id: "typewriter", name: "Typewriter", family: '"American Typewriter", "Courier New", Courier, monospace' },
    { id: "mono", name: "Code", family: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
    { id: "hand", name: "Handwriting", family: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive' },
    { id: "custom", name: "Another font on this computer", family: null }
];

// The CSS font list for a font choice, or null to leave Claude's own font alone.
function fontFamily(id, custom) {
    if (id === "custom") {
        // Keep only the name itself, so nothing typed here can break the page's CSS.
        const name = custom.replace(/["\\;{}<>]/g, "").trim();
        return name ? `"${name}", system-ui, sans-serif` : null;
    }
    const font = fonts.find((item) => item.id === id);
    return font ? font.family : null;
}

// "#336699" as the three numbers claude.ai's older colour values use: "210 50% 40%".
function hslParts(hex) {
    const red = parseInt(hex.slice(1, 3), 16) / 255;
    const green = parseInt(hex.slice(3, 5), 16) / 255;
    const blue = parseInt(hex.slice(5, 7), 16) / 255;
    const most = Math.max(red, green, blue);
    const least = Math.min(red, green, blue);
    const light = (most + least) / 2;
    const spread = most - least;
    let hue = 0;
    let strength = 0;

    if (spread > 0) {
        strength = spread / (1 - Math.abs(2 * light - 1));
        if (most === red) hue = ((green - blue) / spread) % 6;
        else if (most === green) hue = (blue - red) / spread + 2;
        else hue = (red - green) / spread + 4;
    }
    hue = Math.round(hue * 60 + 360) % 360;
    return `${hue} ${Math.round(strength * 100)}% ${Math.round(light * 100)}%`;
}

// Presets are CSS gradients, so they need no image files. `light` marks a pale one, whose
// name is written in dark letters on its tile in the editor.
const presets = [
    {
        id: "dusk",
        name: "Dusk",
        css: "radial-gradient(circle at 15% 20%, rgba(255, 190, 150, 0.35), transparent 45%), linear-gradient(135deg, #1f3a5f, #7b3f61 55%, #d97757)"
    },
    {
        id: "aurora",
        name: "Aurora",
        css: "radial-gradient(circle at 80% 15%, rgba(120, 255, 200, 0.35), transparent 45%), linear-gradient(160deg, #0b3d3a, #1d6f6a 45%, #6c4ab6)"
    },
    {
        id: "ember",
        name: "Ember",
        css: "radial-gradient(circle at 75% 80%, rgba(255, 210, 120, 0.4), transparent 50%), linear-gradient(135deg, #3a0d0d, #a23b1e 55%, #f2a65a)"
    },
    {
        id: "ocean",
        name: "Ocean",
        css: "radial-gradient(circle at 25% 85%, rgba(150, 240, 255, 0.35), transparent 50%), linear-gradient(180deg, #0a2540, #1565a8 60%, #5ec4d6)"
    },
    {
        id: "forest",
        name: "Forest",
        css: "radial-gradient(circle at 80% 20%, rgba(230, 240, 150, 0.3), transparent 45%), linear-gradient(150deg, #0f2a1d, #2f6b3f 55%, #b7c66a)"
    },
    {
        id: "graphite",
        name: "Graphite",
        css: "radial-gradient(circle at 20% 15%, rgba(255, 255, 255, 0.18), transparent 50%), linear-gradient(135deg, #1c1c1e, #4a4a4f 60%, #8a8a90)"
    },
    {
        id: "midnight",
        name: "Midnight",
        css: "radial-gradient(circle at 80% 15%, rgba(110, 140, 255, 0.22), transparent 45%), linear-gradient(160deg, #05070d, #0d1424 55%, #1a2440)"
    },
    {
        id: "paper",
        name: "Paper",
        light: true,
        css: "radial-gradient(circle at 20% 15%, rgba(255, 255, 255, 0.5), transparent 50%), linear-gradient(160deg, #f6efe0, #efe3cb 55%, #e3d2b0)"
    },
    {
        id: "mist",
        name: "Mist",
        light: true,
        css: "radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.5), transparent 50%), linear-gradient(170deg, #e8eef3, #cfdbe6 55%, #b4c6d6)"
    },
    {
        id: "blossom",
        name: "Blossom",
        light: true,
        css: "radial-gradient(circle at 75% 80%, rgba(255, 255, 255, 0.45), transparent 50%), linear-gradient(150deg, #fbe9ec, #f6cfd8 55%, #e8b3c6)"
    }
];

// The frames are black ink drawings. Each one is a small square picture: the browser
// cuts it into a 3 by 3 grid, keeps the corners and stretches or repeats the edge
// pieces along each side of the frame.
const ink = "#111";

function inkPicture(size, drawing) {
    const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" fill="none" stroke="${ink}">${drawing}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(picture)}")`;
}

// A square outline, `inset` in from the edge of the picture.
function outline(size, inset, thickness, extra = "") {
    const side = size - inset * 2;
    return `<rect x="${inset}" y="${inset}" width="${side}" height="${side}" stroke-width="${thickness}" ${extra}/>`;
}

// Makes a line uneven, as if drawn by hand. A bigger `amount` wanders further.
function wobble(id, amount, seed) {
    return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="${seed}"/>
        <feDisplacementMap in="SourceGraphic" scale="${amount}" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
}

// One heavy line with ragged edges.
function brushPicture() {
    return inkPicture(1000, wobble("rough", 44, 3) + outline(1000, 50, 50, 'filter="url(#rough)"'));
}

// Three thin lines that wander over each other, like a border sketched in pen.
function sketchPicture() {
    return inkPicture(1000,
        wobble("first", 40, 11) + wobble("second", 40, 27) + wobble("third", 40, 42) +
        outline(1000, 40, 8, 'filter="url(#first)"') +
        outline(1000, 50, 8, 'filter="url(#second)"') +
        outline(1000, 60, 8, 'filter="url(#third)"'));
}

// Slanted pen strokes between two thin lines.
function hatchPicture() {
    return inkPicture(90,
        `<defs><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M-2,2 L2,-2 M0,10 L10,0 M8,12 L12,8" stroke-width="2.2"/>
        </pattern></defs>
        <path fill="url(#hatch)" stroke="none" fill-rule="evenodd" d="M0,0 H90 V90 H0 Z M30,30 V60 H60 V30 Z"/>` +
        outline(90, 1.5, 3) + outline(90, 28.5, 3));
}

// The Greek key pattern. One hook and one corner are drawn for the top left,
// then turned three times to make the other sides.
function keyPicture() {
    const turns = [90, 180, 270].map((angle) => `<use href="#key" transform="rotate(${angle} 45 45)"/>`);
    return inkPicture(90,
        `<g id="key" stroke-width="3" stroke-linecap="square">
            <path d="M30,27 H60 M54,27 V5 H34 V16 H45"/>
            <path d="M30,27 H27 V30"/>
            <rect x="8" y="8" width="11" height="11"/>
        </g>` + turns.join(""));
}

// A raised frame, for a pop-out look: four sloping sides lit from the top left,
// casting a soft shadow inwards onto the panel it surrounds.
function raisedPicture(top, left, right, bottom) {
    return inkPicture(300,
        `<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
        <rect x="80" y="80" width="156" height="156" stroke="#000" stroke-opacity="0.55" stroke-width="16" filter="url(#soft)"/>
        <g stroke="none">
            <path fill="${top}" d="M0,0 H300 L228,72 H72 Z"/>
            <path fill="${right}" d="M300,0 V300 L228,228 V72 Z"/>
            <path fill="${bottom}" d="M300,300 H0 L72,228 H228 Z"/>
            <path fill="${left}" d="M0,300 V0 L72,72 V228 Z"/>
        </g>
        <rect x="1.5" y="1.5" width="297" height="297" stroke-width="3"/>
        <rect x="70.5" y="70.5" width="159" height="159" stroke-width="3"/>`);
}

// A frame is either a picture cut into edge pieces (source, slice, repeat)
// or a plain coloured border (color, radius). `scale` makes thin styles thin.
const frames = [
    {
        id: "fineliner",
        name: "Fineliner",
        source: "none",
        slice: "1",
        repeat: "stretch",
        color: ink,
        radius: "0px",
        shadow: "none",
        scale: 0.15
    },
    {
        id: "double",
        name: "Double rule",
        source: inkPicture(90, outline(90, 6, 12) + outline(90, 26, 4)),
        slice: "30",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1
    },
    {
        id: "draft",
        name: "Draft",
        // Lines that cross and run past each corner, like a drafting drawing.
        source: inkPicture(90, `<path stroke-width="3" d="M0,20 H90 M0,70 H90 M20,0 V90 M70,0 V90"/>`),
        slice: "30",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1
    },
    {
        id: "brush",
        name: "Brush",
        source: brushPicture(),
        slice: "100",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1
    },
    {
        id: "sketch",
        name: "Sketch",
        source: sketchPicture(),
        slice: "100",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1
    },
    {
        id: "hatching",
        name: "Hatching",
        source: hatchPicture(),
        slice: "30",
        repeat: "round",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1.4
    },
    {
        id: "key",
        name: "Greek key",
        source: keyPicture(),
        slice: "30",
        repeat: "round",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1.3
    },
    {
        id: "raised",
        name: "Pop-out",
        source: raisedPicture("#8a8a8a", "#636363", "#262626", "#141414"),
        slice: "100",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1.6
    },
    {
        id: "raised-pale",
        name: "Pop-out, pale",
        source: raisedPicture("#ffffff", "#e9e5da", "#a39f94", "#7d7a71"),
        slice: "100",
        repeat: "stretch",
        color: "transparent",
        radius: "0px",
        shadow: "none",
        scale: 1.6
    }
];

// The values one frame needs, at a given thickness in pixels.
// `id` is a preset id, "custom" for the uploaded frame, or "none".
// Returns null when there is nothing to draw.
function frameValues(id, width, customUrl, customSlice) {
    let frame = frames.find((item) => item.id === id);

    if (id === "custom" && customUrl && Array.isArray(customSlice)) {
        frame = {
            source: `url("${customUrl}")`,
            slice: customSlice.join(" "),
            repeat: "stretch",
            color: "transparent",
            radius: "0px",
            shadow: "none",
            scale: 1
        };
    }
    if (!frame) {
        return null;
    }
    return {
        width: Math.max(1, Math.round(width * frame.scale)) + "px",
        color: frame.color,
        source: frame.source,
        slice: frame.slice,
        repeat: frame.repeat,
        radius: frame.radius,
        shadow: frame.shadow
    };
}
