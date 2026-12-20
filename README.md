# 🌿 PlantAura – Online Plant Shop

PlantAura is a front-end online plant shop built with plain **HTML, CSS and JavaScript**. Customers can browse more than 50 plants, pots and gardening tools, save favourites, fill a cart and place an order. An admin dashboard lets the shop owner manage plants, orders, customers and messages.

It was developed collaboratively as a team project by **Sabiha, Shamima and Anika**.

> There is no backend. All data (accounts, cart, orders…) is stored in the visitor's own browser with `localStorage`.

## Features

**For customers**
- Shop with 14 categories and live **search**
- **Wishlist** and **cart** with quantity controls and a live cart badge
- Register / login, then **checkout** with address, phone and payment method
- Blog, Tips & Tricks (with videos), Contact form and customer reviews
- Intro video that can be skipped and plays once per session
- Responsive layout with a mobile menu

**For the admin** (`admin-login.html`)
- Add, edit and delete plants with **stock tracking** (they appear in the shop under *New Arrivals*)
- View orders and change their status (Pending → Delivered or Cancelled)
- View customers and **ban / unban** them
- Read contact messages
- Reports: total sales, orders by status, best sellers and low-stock alerts

## Run it

No installation needed.

1. Download or clone this repository.
2. Open **`index.html`** in a browser. (In VS Code, the *Live Server* extension also works.)

## Put it online (GitHub Pages)

1. Push the project to GitHub.
2. Open **Settings → Pages**.
3. Under *Build and deployment*, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

## Project structure

```
PlantAura-OnlinePlantShop/
├── index.html            home page
├── shop.html             products and search
├── wishlist-cart.html    wishlist and cart
├── checkout.html         place an order
├── blog.html             gardening blog
├── tips-tricks.html      plant care tips and videos
├── contact.html          contact form
├── login.html            customer login / register
├── admin-login.html      admin login / register
├── admin-dashboard.html  admin dashboard
├── css/                  aura.css (home page), site.css (shared), admin.css
├── js/                   site.js (cart, wishlist, accounts, orders), admin.js
├── images/               product photos, avatars, icons
└── videos/               intro and tips videos
```

## Demo limits

This is a learning project, not a production shop.

- **Login is not real security.** Everything runs in the browser, so anyone with access to the browser can read or change the data. Passwords are hashed with SHA-256, but never use a real password here.
- **Anyone can create an admin account** on `admin-login.html`.
- Orders, accounts and messages stay on one browser and one device.
- No real payment is taken.
- The social links in the top bar and the contact details are placeholders. Replace them with real ones in `js/site.js` and `contact.html`.

## Tech

HTML5 · CSS3 · vanilla JavaScript · `localStorage`

## Team

Sabiha Ferdousi Saba · Shamima · Anika
