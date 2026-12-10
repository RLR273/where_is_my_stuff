# where_is_my_stuff

A simple web app for keeping track of where your belongings are across several locations, such as home, a relative's house or a storage unit.

**Live app:** https://rlr273.github.io/where_is_my_stuff/

## Install it on your phone

The app installs to your home screen like a normal app, with its own icon. It opens full screen and works without an internet connection.

- **iPhone (Safari):** open the live link, tap the Share button, then **Add to Home Screen**.
- **Android (Chrome):** open the live link, tap the ⋮ menu, then **Install app** (or **Add to Home screen**).

## Features

- **Location tabs:** one tab per place, with an optional town or postcode and a description for useful notes (key holders, access codes, opening hours). Each tab shows how many items are there.
- **Search everything:** the search box looks through every location at once, matching item names, categories, notes and the exact spot. Click "Open tab" on a result to go to that location.
- **Categories:** items are grouped by category (Clothing, Shoes, Electronics, Documents, Military kit, Surfboards, Tools and more). You can add, rename or delete categories, and filter a location by category.
- **Item details:** name, quantity, the exact spot (for example "Loft, blue box 3") and notes. Edit an item to change any of these, including moving it to another location.
- **Backup:** Export downloads all your data as a JSON file, and Import loads it back.

## Where your data is stored

Everything is saved in your browser's local storage on the device you're using. Nothing is sent to a server. This means:

- Data on your phone and your laptop is kept separately. Use Export on one device and Import on the other to copy it across.
- Clearing your browser data deletes it. Export a backup now and then.

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Structure

```
index.html      Page markup and dialogs
css/styles.css  Styles
js/app.js       App logic: locations, items, categories, search, storage
manifest.webmanifest  App name, colours and icons for installing on a phone
sw.js           Service worker: caches the app so it works offline
icons/          App icon (UK outline with a magnifying glass) in each size
```

When you change any app file, bump `CACHE_VERSION` in `sw.js` (for example `wims-v2`) so installed copies pick up the update.
