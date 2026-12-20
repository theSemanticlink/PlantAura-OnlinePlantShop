/* =========================================================
   PlantAura - shared script (loaded on every page)
   ---------------------------------------------------------
   Everything is stored in the browser's localStorage, so the
   site works with no server. This is a front-end demo: the
   login system is NOT real security (see README).

   Public API: window.PA
   ========================================================= */
(function () {
    'use strict';

    var K = {
        cart: 'cart',
        wishlist: 'wishlist',
        users: 'users',
        user: 'currentUser',
        admins: 'admins',
        admin: 'loggedInAdmin',
        orders: 'orders',
        plants: 'plants',
        messages: 'messages'
    };

    /* ---------- tiny helpers ---------- */

    function read(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            if (raw === null) return fallback;
            var val = JSON.parse(raw);
            return val === null || val === undefined ? fallback : val;
        } catch (e) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    function remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (e) {}
    }

    function esc(s) {
        return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[c];
        });
    }

    function money(n) {
        n = Number(n) || 0;
        return '৳' + (Math.round(n * 100) / 100).toLocaleString('en-US');
    }

    function fmtDate(iso) {
        var d = new Date(iso);
        return isNaN(d.getTime()) ? String(iso || '') : d.toLocaleString();
    }

    function safeImg(src) {
        return typeof src === 'string' && /^images\/[\w.\-]+$/.test(src) ? src : '';
    }

    function el(tag, props, children) {
        var node = document.createElement(tag);
        props = props || {};
        Object.keys(props).forEach(function (k) {
            if (k === 'text') node.textContent = props[k];
            else if (k === 'class') node.className = props[k];
            else if (k.indexOf('on') === 0) node.addEventListener(k.slice(2), props[k]);
            else node.setAttribute(k, props[k]);
        });
        (children || []).forEach(function (c) {
            node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        });
        return node;
    }

    /* ---------- toast ---------- */

    function toast(message, opts) {
        opts = opts || {};
        var wrap = document.querySelector('.pa-toast-wrap');
        if (!wrap) {
            wrap = el('div', {
                'class': 'pa-toast-wrap',
                'role': 'status',
                'aria-live': 'polite'
            });
            document.body.appendChild(wrap);
        }
        var t = el('div', {
            'class': 'pa-toast' + (opts.type ? ' ' + opts.type : '')
        }, [message]);
        if (opts.href) t.appendChild(el('a', {
            href: opts.href,
            text: opts.label || 'Open'
        }));
        wrap.appendChild(t);
        setTimeout(function () {
            t.remove();
        }, opts.ms || 3200);
    }

    /* ---------- admin-managed plants (stock) ---------- */

    function getPlants() {
        var list = read(K.plants, []);
        if (!Array.isArray(list)) return [];
        return list.filter(function (p) {
            return p && typeof p.name === 'string';
        }).map(function (p, i) {
            return {
                id: p.id || 'p' + i,
                name: p.name,
                price: Number(p.price) || 0,
                stock: Math.max(0, parseInt(p.stock, 10) || 0),
                category: p.category || 'General'
            };
        });
    }

    function findPlant(name) {
        return getPlants().filter(function (p) {
            return p.name === name;
        })[0] || null;
    }

    /* ---------- cart ---------- */

    function getCart() {
        var c = read(K.cart, []);
        if (!Array.isArray(c)) return [];
        return c.filter(function (i) {
            return i && typeof i.name === 'string' && isFinite(i.price) && i.qty > 0;
        }).map(function (i) {
            return {
                name: i.name,
                price: Number(i.price),
                qty: Math.min(99, parseInt(i.qty, 10) || 1),
                img: safeImg(i.img)
            };
        });
    }

    function saveCart(cart) {
        write(K.cart, cart);
        updateBadge();
    }

    function cartCount() {
        return getCart().reduce(function (n, i) {
            return n + i.qty;
        }, 0);
    }

    function cartTotal(cart) {
        return (cart || getCart()).reduce(function (sum, i) {
            return sum + i.price * i.qty;
        }, 0);
    }

    function addToCart(name, price, img) {
        price = Number(price);
        if (!name || !isFinite(price)) return false;
        var cart = getCart();
        var item = cart.filter(function (i) {
            return i.name === name;
        })[0];
        var wanted = (item ? item.qty : 0) + 1;
        var plant = findPlant(name);
        if (plant && wanted > plant.stock) {
            toast(plant.stock === 0 ? name + ' is out of stock.' : 'Only ' + plant.stock + ' of ' + name + ' left.', {
                type: 'error'
            });
            return false;
        }
        if (item) item.qty = Math.min(99, wanted);
        else cart.push({
            name: name,
            price: price,
            qty: 1,
            img: safeImg(img)
        });
        saveCart(cart);
        toast('Added “' + name + '” to your cart', {
            href: 'wishlist-cart.html',
            label: 'View cart',
            type: 'ok'
        });
        return true;
    }

    function setQty(name, qty) {
        var cart = getCart();
        var item = cart.filter(function (i) {
            return i.name === name;
        })[0];
        if (!item) return;
        qty = parseInt(qty, 10) || 0;
        if (qty <= 0) {
            cart = cart.filter(function (i) {
                return i.name !== name;
            });
        } else {
            var plant = findPlant(name);
            if (plant && qty > plant.stock) {
                toast('Only ' + plant.stock + ' of ' + name + ' left.', {
                    type: 'error'
                });
                qty = plant.stock;
            }
            item.qty = Math.min(99, qty);
        }
        saveCart(cart);
    }

    function removeFromCart(name) {
        saveCart(getCart().filter(function (i) {
            return i.name !== name;
        }));
    }

    function clearCart() {
        saveCart([]);
    }

    /* ---------- wishlist ---------- */

    function getWishlist() {
        var w = read(K.wishlist, []);
        if (!Array.isArray(w)) return [];
        return w.map(function (i) {
            if (typeof i === 'string') return {
                name: i,
                price: null,
                img: ''
            };
            return i && typeof i.name === 'string' ? {
                name: i.name,
                price: isFinite(i.price) && i.price !== null ? Number(i.price) : null,
                img: safeImg(i.img)
            } : null;
        }).filter(Boolean);
    }

    function addToWishlist(name, price, img) {
        if (!name) return false;
        var list = getWishlist();
        var exists = list.some(function (i) {
            return i.name === name;
        });
        if (exists) {
            toast('“' + name + '” is already in your wishlist.', {
                href: 'wishlist-cart.html',
                label: 'View'
            });
            return false;
        }
        list.push({
            name: name,
            price: isFinite(price) ? Number(price) : null,
            img: safeImg(img)
        });
        write(K.wishlist, list);
        toast('Added “' + name + '” to your wishlist', {
            href: 'wishlist-cart.html',
            label: 'View',
            type: 'ok'
        });
        return true;
    }

    function removeFromWishlist(name) {
        write(K.wishlist, getWishlist().filter(function (i) {
            return i.name !== name;
        }));
    }

    /* ---------- accounts (demo only) ---------- */

    function hashPw(salt, pw) {
        var text = 'plantaura:' + String(salt).toLowerCase() + ':' + pw;
        try {
            if (window.crypto && window.crypto.subtle && window.TextEncoder) {
                return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
                    return 'sha256:' + Array.prototype.map.call(new Uint8Array(buf), function (b) {
                        return ('0' + b.toString(16)).slice(-2);
                    }).join('');
                });
            }
        } catch (e) {}
        return Promise.resolve('plain:' + text);
    }

    function verifyPw(stored, salt, pw) {
        return hashPw(salt, pw).then(function (h) {
            return stored === h || stored === 'plain:plantaura:' + String(salt).toLowerCase() + ':' + pw;
        });
    }

    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function validateSignup(o) {
        if (!o.username || o.username.length < 3 || o.username.length > 30) return 'Username must be 3–30 characters.';
        if (!EMAIL_RE.test(o.email)) return 'Please enter a valid email address.';
        if (!o.password || o.password.length < 6) return 'Password must be at least 6 characters.';
        return '';
    }

    function register(storeKey, o) {
        o = {
            username: String(o.username || '').trim(),
            email: String(o.email || '').trim().toLowerCase(),
            password: String(o.password || '')
        };
        var problem = validateSignup(o);
        if (problem) return Promise.resolve({
            ok: false,
            error: problem
        });
        var list = read(storeKey, []);
        if (!Array.isArray(list)) list = [];
        var taken = list.some(function (u) {
            return u.username.toLowerCase() === o.username.toLowerCase();
        });
        if (taken) return Promise.resolve({
            ok: false,
            error: 'That username is already taken.'
        });
        var emailTaken = list.some(function (u) {
            return u.email === o.email;
        });
        if (emailTaken) return Promise.resolve({
            ok: false,
            error: 'That email is already registered. Please log in.'
        });
        return hashPw(o.username, o.password).then(function (h) {
            list.push({
                username: o.username,
                email: o.email,
                pass: h,
                banned: false,
                joined: new Date().toISOString()
            });
            write(storeKey, list);
            return {
                ok: true
            };
        });
    }

    function login(storeKey, sessionKey, id, password) {
        id = String(id || '').trim().toLowerCase();
        password = String(password || '');
        if (!id || !password) return Promise.resolve({
            ok: false,
            error: 'Please fill in all fields.'
        });
        var list = read(storeKey, []);
        if (!Array.isArray(list)) list = [];
        var user = list.filter(function (u) {
            return u.username.toLowerCase() === id || u.email === id;
        })[0];
        var bad = {
            ok: false,
            error: 'Invalid username/email or password.'
        };
        if (!user) return Promise.resolve(bad);
        return verifyPw(user.pass, user.username, password).then(function (good) {
            if (!good) return bad;
            if (user.banned) return {
                ok: false,
                error: 'This account has been suspended. Please contact support.'
            };
            write(sessionKey, user.username);
            return {
                ok: true,
                user: user
            };
        });
    }

    function sessionUser(storeKey, sessionKey) {
        var name = read(sessionKey, null);
        if (!name) return null;
        var list = read(storeKey, []);
        var user = Array.isArray(list) ? list.filter(function (u) {
            return u.username === name;
        })[0] : null;
        if (!user || user.banned) {
            remove(sessionKey);
            return null;
        }
        return user;
    }

    /* ---------- orders ---------- */

    function placeOrder(info) {
        var user = sessionUser(K.users, K.user);
        if (!user) return {
            ok: false,
            error: 'Please log in to place an order.'
        };
        var cart = getCart();
        if (!cart.length) return {
            ok: false,
            error: 'Your cart is empty.'
        };
        var plants = getPlants();
        for (var i = 0; i < cart.length; i++) {
            var p = plants.filter(function (x) {
                return x.name === cart[i].name;
            })[0];
            if (p && cart[i].qty > p.stock) return {
                ok: false,
                error: p.stock === 0 ? cart[i].name + ' just went out of stock.' : 'Only ' + p.stock + ' of ' + cart[i].name + ' left.'
            };
        }
        if (plants.length) {
            cart.forEach(function (item) {
                plants.forEach(function (p) {
                    if (p.name === item.name) p.stock = Math.max(0, p.stock - item.qty);
                });
            });
            write(K.plants, plants);
        }
        var order = {
            id: 'PA-' + Date.now().toString(36).toUpperCase(),
            user: user.username,
            items: cart,
            total: cartTotal(cart),
            address: String(info.address || '').trim(),
            phone: String(info.phone || '').trim(),
            payment: String(info.payment || 'Cash on Delivery'),
            status: 'Pending',
            date: new Date().toISOString()
        };
        var orders = read(K.orders, []);
        if (!Array.isArray(orders)) orders = [];
        orders.push(order);
        if (!write(K.orders, orders)) return {
            ok: false,
            error: 'Could not save the order (browser storage is full or blocked).'
        };
        clearCart();
        return {
            ok: true,
            order: order
        };
    }

    /* ---------- contact messages ---------- */

    function saveMessage(m) {
        var list = read(K.messages, []);
        if (!Array.isArray(list)) list = [];
        list.push({
            id: 'M-' + Date.now().toString(36).toUpperCase(),
            name: String(m.name || '').trim(),
            email: String(m.email || '').trim(),
            message: String(m.message || '').trim(),
            date: new Date().toISOString()
        });
        return write(K.messages, list);
    }

    /* ---------- header / footer ---------- */

    function updateBadge() {
        var badge = document.getElementById('pa-cart-badge');
        if (!badge) return;
        var n = cartCount();
        badge.textContent = n;
        badge.hidden = n === 0;
    }

    function headerHtml(page) {
        function link(href, key, label) {
            return '<a href="' + href + '"' + (page === key ? ' class="active" aria-current="page"' : '') + '>' + label + '</a>';
        }
        var user = sessionUser(K.users, K.user);
        var auth = user ?
            '<span class="pa-user">👤 ' + esc(user.username) + '</span><button type="button" data-pa-logout>Logout</button>' :
            link('login.html', 'login', 'Login');
        return '' +
            '<div class="pa-topbar">' +
            '<span>Contact Us: <a href="#" data-placeholder>Facebook</a><a href="#" data-placeholder>Instagram</a><a href="#" data-placeholder>Twitter</a></span>' +
            '<strong>📞 +880 1234 567890</strong>' +
            '</div>' +
            '<div class="pa-header">' +
            '<a class="pa-brand" href="index.html">🌿 PlantAura</a>' +
            '<button type="button" class="pa-menu-btn" aria-label="Toggle menu" aria-expanded="false">☰</button>' +
            '<nav class="pa-nav" aria-label="Main">' +
            link('index.html', 'home', 'Home') +
            link('shop.html', 'shop', 'Shop') +
            link('blog.html', 'blog', 'Blog') +
            link('tips-tricks.html', 'tips', 'Tips &amp; Tricks') +
            link('contact.html', 'contact', 'Contact') +
            '<a href="wishlist-cart.html"' + (page === 'cart' ? ' class="active" aria-current="page"' : '') + '>❤️ Wishlist &amp; 🛒 Cart<span class="pa-badge" id="pa-cart-badge" hidden>0</span></a>' +
            auth +
            '</nav>' +
            '</div>';
    }

    function footerHtml() {
        return '' +
            '<footer class="pa-footer">' +
            '<div>© ' + new Date().getFullYear() + ' PlantAura – Online Plant Shop · Crafted with 🌱 by Sabiha, Shamima &amp; Anika</div>' +
            '<div>' +
            '<a href="index.html">Home</a><a href="shop.html">Shop</a><a href="contact.html">Contact</a><a href="admin-login.html">Admin Panel</a>' +
            '</div>' +
            '</footer>';
    }

    function replaceWithHtml(node, html) {
        var tmp = document.createElement('div');
        tmp.innerHTML = html;
        node.replaceWith.apply(node, Array.prototype.slice.call(tmp.childNodes));
    }

    function mountLayout() {
        var page = document.body.getAttribute('data-page') || '';
        var h = document.getElementById('site-header');
        if (h) replaceWithHtml(h, headerHtml(page));
        var f = document.getElementById('site-footer');
        if (f) replaceWithHtml(f, footerHtml());

        document.addEventListener('click', function (e) {
            var t = e.target;
            if (!(t instanceof Element)) return;
            if (t.closest('[data-placeholder]')) {
                e.preventDefault();
                return;
            }
            if (t.closest('[data-pa-logout]')) {
                remove(K.user);
                toast('You have been logged out.');
                setTimeout(function () {
                    location.reload();
                }, 500);
                return;
            }
            var btn = t.closest('.pa-menu-btn');
            if (btn) {
                var nav = document.querySelector('.pa-nav');
                var open = nav.classList.toggle('open');
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
        });
        updateBadge();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountLayout);
    else mountLayout();

    // keep the badge right when another tab changes the cart
    window.addEventListener('storage', function (e) {
        if (e.key === K.cart) updateBadge();
    });

    /* ---------- public API ---------- */

    window.PA = {
        keys: K,
        read: read,
        write: write,
        remove: remove,
        esc: esc,
        money: money,
        fmtDate: fmtDate,
        el: el,
        toast: toast,
        getPlants: getPlants,
        getCart: getCart,
        cartCount: cartCount,
        cartTotal: cartTotal,
        addToCart: addToCart,
        setQty: setQty,
        removeFromCart: removeFromCart,
        clearCart: clearCart,
        getWishlist: getWishlist,
        addToWishlist: addToWishlist,
        removeFromWishlist: removeFromWishlist,
        registerUser: function (o) {
            return register(K.users, o);
        },
        loginUser: function (id, pw) {
            return login(K.users, K.user, id, pw);
        },
        currentUser: function () {
            return sessionUser(K.users, K.user);
        },
        logoutUser: function () {
            remove(K.user);
        },
        registerAdmin: function (o) {
            return register(K.admins, o);
        },
        loginAdmin: function (id, pw) {
            return login(K.admins, K.admin, id, pw);
        },
        currentAdmin: function () {
            return sessionUser(K.admins, K.admin);
        },
        logoutAdmin: function () {
            remove(K.admin);
        },
        placeOrder: placeOrder,
        saveMessage: saveMessage
    };

    // The shop's buttons call these two directly from the HTML.
    window.addToCart = addToCart;
    window.addToWishlist = addToWishlist;
})();
