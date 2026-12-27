# Splitbrr

Short for "split bersama". Splitbrr turns a restaurant receipt into a WhatsApp link where every friend sees what they owe, and exactly why.

This repository holds the design mockups. There is no app code yet.

## See the screens

Open `mockups/index.html` in a browser and follow the main buttons. Tap the cookie to replay the intro. The sun or moon button switches between the light and dark theme on every screen. Your choice is remembered, and until you pick one the screens follow your device. Other controls are not wired up.

| Screen | File |
| --- | --- |
| Start, with the animated intro | `mockups/index.html` |
| Check items | `mockups/cek-item.html` |
| Add friends | `mockups/tambah-teman.html` |
| Who had what | `mockups/siapa-makan.html` |
| Result | `mockups/hasil.html` |
| Share | `mockups/bagikan.html` |
| Friend's page | `mockups/halaman-teman.html` |
| Logo sheet | `mockups/logo.html` |

Pictures of each screen, in both themes, are in `mockups/screens`, and the logo as SVG is in `logo`.

## Sample bill

The names, restaurant and account numbers are made up. The figures are the same on every screen, so they can serve as a first test for the calculator.

| | Rp |
| --- | ---: |
| Subtotal | 264.000 |
| Discount 10% | −26.400 |
| Service 5% | 11.880 |
| Tax (PB1) 10% | 24.948 |
| **Total** | **274.428** |

Raka 63.240, Sari 50.241, Bimo 96.153, Nadia 64.794.

Proposed rounding rule: friends' shares round in their favour, and the payer covers the leftover (Rp6 here).
