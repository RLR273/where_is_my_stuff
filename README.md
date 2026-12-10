# where_is_my_stuff

A simple web app for keeping track of where your belongings are across several locations, such as home, a relative's house or a storage unit.

**Live app:** https://rlr273.github.io/where_is_my_stuff/

## Features

- **Location tabs:** one tab per place, with an optional town or postcode. Each tab shows how many items are there.
- **Search everything:** the search box looks through every location at once, matching item names, categories, notes and the exact spot. Click "Open tab" on a result to go to that location.
- **Categories:** items are grouped by category (Clothing, Electronics, Documents, Kitchen, Tools and more). You can add, rename or delete categories, and filter a location by category.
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
```
