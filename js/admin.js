/* =========================================================
   PlantAura - admin dashboard (data lives in localStorage)
   ========================================================= */
(function () {
    'use strict';

    var admin = PA.currentAdmin();
    if (!admin) {
        location.replace('admin-login.html');
        return;
    }

    var K = PA.keys;
    var el = PA.el;
    var $ = function (id) {
        return document.getElementById(id);
    };
    var STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    var LOW_STOCK = 5;

    $('adminName').textContent = '👤 ' + admin.username;
    $('dash').hidden = false;
    $('adminLogout').addEventListener('click', function () {
        PA.logoutAdmin();
        location.href = 'admin-login.html';
    });

    /* ---------- data helpers ---------- */

    function list(key) {
        var v = PA.read(key, []);
        return Array.isArray(v) ? v : [];
    }

    function plants() {
        return list(K.plants).filter(function (p) {
            return p && typeof p.name === 'string';
        });
    }

    function orders() {
        return list(K.orders).filter(function (o) {
            return o && Array.isArray(o.items);
        });
    }

    function users() {
        return list(K.users);
    }

    function table(headers, rows, emptyText) {
        if (!rows.length) return el('p', {
            'class': 'pa-empty',
            text: emptyText
        });
        return el('div', {
            'class': 'pa-table-wrap'
        }, [el('table', {
            'class': 'pa-table'
        }, [
            el('thead', {}, [el('tr', {}, headers.map(function (h) {
                return el('th', {
                    text: h
                });
            }))]),
            el('tbody', {}, rows)
        ])]);
    }

    function cell(content) {
        return el('td', {}, [typeof content === 'string' ? document.createTextNode(content) : content]);
    }

    function tag(text, kind) {
        return el('span', {
            'class': 'tag ' + kind,
            text: text
        });
    }

    function say(text, type) {
        var m = $('plantMsg');
        m.textContent = text;
        m.className = 'pa-msg ' + (type || '');
    }

    /* ---------- tabs ---------- */

    function openTab(name) {
        document.querySelectorAll('.ad-tabs button').forEach(function (b) {
            b.setAttribute('aria-selected', b.getAttribute('data-tab') === name);
        });
        ['plants', 'orders', 'users', 'messages', 'reports'].forEach(function (t) {
            $('tab-' + t).hidden = t !== name;
        });
    }
    document.querySelector('.ad-tabs').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-tab]');
        if (b) openTab(b.getAttribute('data-tab'));
    });

    /* ---------- summary numbers ---------- */

    function sales() {
        return orders().filter(function (o) {
            return o.status !== 'Cancelled';
        }).reduce(function (sum, o) {
            return sum + (Number(o.total) || 0);
        }, 0);
    }

    function lowStock() {
        return plants().filter(function (p) {
            return (parseInt(p.stock, 10) || 0) <= LOW_STOCK;
        });
    }

    function renderStats() {
        $('statOrders').textContent = orders().length;
        $('statSales').textContent = PA.money(sales());
        $('statUsers').textContent = users().length;
        var low = lowStock().length;
        $('statLow').textContent = low;
        $('statLowCard').classList.toggle('warn', low > 0);
    }

    /* ---------- plants ---------- */

    var editingId = null;

    function resetPlantForm() {
        editingId = null;
        $('plantForm').reset();
        $('plantStock').value = 10;
        $('plantFormTitle').textContent = '🌱 Add a plant';
        $('plantSubmit').textContent = 'Add plant';
        $('plantCancel').hidden = true;
    }

    function renderPlants() {
        var rows = plants().map(function (p) {
            var stock = parseInt(p.stock, 10) || 0;
            var input = el('input', {
                type: 'number',
                min: '0',
                step: '1',
                value: String(stock),
                'class': 'ad-stock',
                'aria-label': 'Stock of ' + p.name,
                onchange: function (e) {
                    var all = plants();
                    all.forEach(function (x) {
                        if (x.id === p.id) x.stock = Math.max(0, parseInt(e.target.value, 10) || 0);
                    });
                    PA.write(K.plants, all);
                    renderAll();
                }
            });
            return el('tr', {}, [
                cell(p.name),
                cell(p.category || 'General'),
                cell(PA.money(p.price)),
                cell(input),
                cell(stock === 0 ? tag('Out of stock', 'bad') : stock <= LOW_STOCK ? tag('Low', 'low') : tag('OK', 'ok')),
                cell(el('span', {}, [
                    el('button', {
                        type: 'button',
                        'class': 'pa-btn small',
                        text: 'Edit',
                        onclick: function () {
                            editingId = p.id;
                            $('plantName').value = p.name;
                            $('plantCategory').value = p.category || '';
                            $('plantPrice').value = p.price;
                            $('plantStock').value = stock;
                            $('plantFormTitle').textContent = '✏️ Edit plant';
                            $('plantSubmit').textContent = 'Save changes';
                            $('plantCancel').hidden = false;
                            $('plantName').focus();
                            window.scrollTo({
                                top: 0,
                                behavior: 'smooth'
                            });
                        }
                    }), ' ',
                    el('button', {
                        type: 'button',
                        'class': 'pa-btn small danger',
                        text: 'Delete',
                        onclick: function () {
                            if (!window.confirm('Delete “' + p.name + '”?')) return;
                            PA.write(K.plants, plants().filter(function (x) {
                                return x.id !== p.id;
                            }));
                            if (editingId === p.id) resetPlantForm();
                            renderAll();
                        }
                    })
                ]))
            ]);
        });
        var box = $('plantTable');
        box.textContent = '';
        box.appendChild(table(['Plant', 'Category', 'Price', 'Stock', 'Status', 'Actions'], rows, 'No plants added yet.'));
    }

    $('plantCancel').addEventListener('click', function () {
        resetPlantForm();
        say('', '');
    });

    $('plantForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var name = $('plantName').value.trim();
        var price = Number($('plantPrice').value);
        var stock = parseInt($('plantStock').value, 10);
        if (!name) return say('Please enter a plant name.', 'error');
        if (!isFinite(price) || price < 0 || $('plantPrice').value === '') return say('Please enter a valid price.', 'error');
        if (!isFinite(stock) || stock < 0) return say('Please enter a valid stock number.', 'error');

        var all = plants();
        var clash = all.some(function (p) {
            return p.name.toLowerCase() === name.toLowerCase() && p.id !== editingId;
        });
        if (clash) return say('A plant with that name already exists.', 'error');

        if (editingId) {
            all.forEach(function (p) {
                if (p.id === editingId) {
                    p.name = name;
                    p.price = price;
                    p.stock = stock;
                    p.category = $('plantCategory').value.trim() || 'General';
                }
            });
            say('✏️ Plant updated.', 'ok');
        } else {
            all.push({
                id: 'p' + Date.now().toString(36),
                name: name,
                price: price,
                stock: stock,
                category: $('plantCategory').value.trim() || 'General'
            });
            say('✅ Plant added. It now shows in the shop.', 'ok');
        }
        PA.write(K.plants, all);
        resetPlantForm();
        renderAll();
    });

    /* ---------- orders ---------- */

    // keep admin-tracked stock right when an order is cancelled / restored
    function adjustStock(order, direction) {
        var all = plants();
        if (!all.length) return;
        order.items.forEach(function (item) {
            all.forEach(function (p) {
                if (p.name === item.name) p.stock = Math.max(0, (parseInt(p.stock, 10) || 0) + direction * item.qty);
            });
        });
        PA.write(K.plants, all);
    }

    function renderOrders() {
        var all = orders().slice().reverse();
        var rows = all.map(function (o) {
            var select = el('select', {
                'aria-label': 'Status of order ' + o.id,
                onchange: function (e) {
                    var list2 = orders();
                    list2.forEach(function (x) {
                        if (x.id !== o.id) return;
                        var was = x.status;
                        x.status = e.target.value;
                        if (was !== 'Cancelled' && x.status === 'Cancelled') adjustStock(x, +1);
                        if (was === 'Cancelled' && x.status !== 'Cancelled') adjustStock(x, -1);
                    });
                    PA.write(K.orders, list2);
                    renderAll();
                }
            }, STATUSES.map(function (s) {
                var opt = el('option', {
                    value: s,
                    text: s
                });
                if (s === (o.status || 'Pending')) opt.selected = true;
                return opt;
            }));
            var items = el('ul', {
                'class': 'ad-list'
            }, o.items.map(function (i) {
                return el('li', {
                    text: i.name + ' × ' + i.qty
                });
            }));
            var who = el('div', {}, [
                el('strong', {
                    text: o.user || 'guest'
                }),
                el('div', {
                    'class': 'ad-small',
                    text: o.phone || ''
                }),
                el('div', {
                    'class': 'ad-small',
                    text: o.address || ''
                })
            ]);
            return el('tr', {}, [
                cell(el('div', {}, [el('strong', {
                    text: o.id
                }), el('div', {
                    'class': 'ad-small',
                    text: PA.fmtDate(o.date)
                })])),
                cell(who),
                cell(items),
                cell(PA.money(o.total)),
                cell(o.payment || ''),
                cell(select)
            ]);
        });
        var box = $('orderTable');
        box.textContent = '';
        box.appendChild(table(['Order', 'Customer', 'Items', 'Total', 'Payment', 'Status'], rows, '📭 No orders yet.'));
    }

    /* ---------- users ---------- */

    function renderUsers() {
        var rows = users().map(function (u) {
            return el('tr', {}, [
                cell(u.username),
                cell(u.email || ''),
                cell(u.joined ? new Date(u.joined).toLocaleDateString() : ''),
                cell(u.banned ? tag('Banned', 'bad') : tag('Active', 'ok')),
                cell(el('button', {
                    type: 'button',
                    'class': 'pa-btn small ' + (u.banned ? '' : 'danger'),
                    text: u.banned ? 'Unban' : 'Ban',
                    onclick: function () {
                        var all = users();
                        all.forEach(function (x) {
                            if (x.username === u.username) x.banned = !x.banned;
                        });
                        PA.write(K.users, all);
                        renderAll();
                    }
                }))
            ]);
        });
        var box = $('userTable');
        box.textContent = '';
        box.appendChild(table(['Username', 'Email', 'Joined', 'Status', 'Action'], rows, '👥 No customers registered yet.'));
    }

    /* ---------- messages ---------- */

    function renderMessages() {
        var box = $('messageList');
        box.textContent = '';
        var msgs = list(K.messages).slice().reverse();
        if (!msgs.length) {
            box.appendChild(el('p', {
                'class': 'pa-empty',
                text: '📭 No messages yet.'
            }));
            return;
        }
        msgs.forEach(function (m) {
            box.appendChild(el('div', {
                'class': 'ad-msg-card'
            }, [
                el('div', {
                    'class': 'meta',
                    text: (m.name || 'Anonymous') + ' · ' + (m.email || '') + ' · ' + PA.fmtDate(m.date)
                }),
                el('p', {
                    text: m.message || ''
                }),
                el('button', {
                    type: 'button',
                    'class': 'pa-btn small danger',
                    text: 'Delete',
                    onclick: function () {
                        PA.write(K.messages, list(K.messages).filter(function (x) {
                            return x.id !== m.id;
                        }));
                        renderMessages();
                    }
                })
            ]));
        });
    }

    /* ---------- reports ---------- */

    function renderReports() {
        var box = $('reportBox');
        box.textContent = '';
        var live = orders().filter(function (o) {
            return o.status !== 'Cancelled';
        });
        var totals = {};
        live.forEach(function (o) {
            o.items.forEach(function (i) {
                totals[i.name] = (totals[i.name] || 0) + i.qty;
            });
        });
        var top = Object.keys(totals).sort(function (a, b) {
            return totals[b] - totals[a];
        }).slice(0, 5);

        var byStatus = {};
        orders().forEach(function (o) {
            var s = o.status || 'Pending';
            byStatus[s] = (byStatus[s] || 0) + 1;
        });

        box.appendChild(el('h3', {
            text: '💰 Sales'
        }));
        box.appendChild(el('p', {
            text: 'Total sales (cancelled orders excluded): ' + PA.money(sales()) + ' from ' + live.length + ' order(s).'
        }));

        box.appendChild(el('h3', {
            text: '📦 Orders by status'
        }));
        box.appendChild(Object.keys(byStatus).length ? el('ul', {
            'class': 'ad-list'
        }, Object.keys(byStatus).map(function (s) {
            return el('li', {
                text: s + ': ' + byStatus[s]
            });
        })) : el('p', {
            'class': 'ad-small',
            text: 'No orders yet.'
        }));

        box.appendChild(el('h3', {
            text: '⭐ Best sellers'
        }));
        box.appendChild(top.length ? el('ol', {
            'class': 'ad-list'
        }, top.map(function (n) {
            return el('li', {
                text: n + ' — ' + totals[n] + ' sold'
            });
        })) : el('p', {
            'class': 'ad-small',
            text: 'Nothing sold yet.'
        }));

        box.appendChild(el('h3', {
            text: '🔔 Stock alerts (' + LOW_STOCK + ' or fewer left)'
        }));
        var low = lowStock();
        box.appendChild(low.length ? el('ul', {
            'class': 'ad-list'
        }, low.map(function (p) {
            return el('li', {
                text: p.name + ' — ' + (parseInt(p.stock, 10) || 0) + ' left'
            });
        })) : el('p', {
            'class': 'ad-small',
            text: plants().length ? '✅ Every plant is well stocked.' : 'Add plants on the Plants tab to track their stock.'
        }));
    }

    function renderAll() {
        renderStats();
        renderPlants();
        renderOrders();
        renderUsers();
        renderMessages();
        renderReports();
    }

    renderAll();
})();
