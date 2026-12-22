# Anime Auction Draft — Mobile Edition

A mobile-first, two-player auction draft with Anime Draft and Superhero Draft modes. Players can join from different countries using a six-character room code. Live room state is synchronized through Supabase Realtime.

## Features

- Mobile-first responsive interface (Safari / Chrome).
- Private two-player rooms with a shareable six-character code.
- $20 budget and five roster slots per player.
- Alternating auction turns: bid or PASS.
- Automatic budget deduction and roster tracking.
- Built-in random pool of 91 characters across five anime series.
- Character artwork lookup via AniList GraphQL for most characters; custom local portraits are bundled for Sosuke Aizen, Kenpachi Zaraki, and Kaname Tosen. The host saves the selected image URL/path to the shared room state.
- Live updates between both phones.
- Final team screen.
- Superhero Draft: a separate mode with 33 randomly revealed superpowers, the same $20 budget, five slots per player, and a final showcase of the abilities each player bought. No automatic winner or battle simulation.

## Important

Character images are fetched from AniList using its public GraphQL API. If that service is unavailable, the auction still proceeds without artwork. The project includes three user-provided character image files in the `images/` folder. Other character portraits are still loaded from AniList when available.



This is a starter project, not a hosted service. To play online, you must connect a Supabase project and deploy the static site. The included SQL policies are intentionally permissive for a quick private-room prototype. Anyone who knows a room code can potentially read or alter that room. Do not use this version for real-money wagering, payments, or sensitive information.

## 1. Create a free Supabase project

1. Open https://supabase.com and create a project.
2. In the project dashboard, open **SQL Editor**.
3. Open `supabase.sql` from this project, copy all of it, and run it.
4. Open **Project Settings → API**.
5. Copy the Project URL and the `anon` / publishable key.

## 2. Connect the app

The starter package can be preconfigured with your project URL and publishable key. Never put a `service_role` or secret key in browser code.

Never put a `service_role` key in browser code.

## 3. Deploy the website

Easy option: GitHub Pages.

1. Create a GitHub repository, for example `anime-auction-draft`.
2. Upload `index.html`, `styles.css`, and `app.js`.
3. In repository **Settings → Pages**, choose deploy from the `main` branch and root folder.
4. Wait for GitHub Pages to publish the site.
5. Open the published HTTPS link on your phone.
6. Create a room and send the six-character room code to your friend.

You can also deploy the folder with Netlify or Cloudflare Pages.

## How to play

1. Both players open the same published website.
2. The room creator selects Anime Draft or Superhero Draft before creating the room. The invited player automatically joins that selected mode.
3. One player creates a room and shares the six-character code.
4. The other player enters their name and the room code.
5. The host starts the draft. The first random character or superpower is revealed automatically.
6. Players alternate turns. On your turn, raise the bid using +$1, +$2 or +$5, or choose PASS.
7. If the opponent passes after a bid, the highest bidder wins the character or ability and pays the bid.
8. After each auction, the host reveals the next random item. Previously revealed items are blocked from appearing again.
9. Repeat until both players have five items, then compare the completed teams or superheroes. In Superhero Draft, the game only displays the builds; players decide who is cooler.

### Auction rules in this version

- Both players start with $20 and five slots.
- Bids are whole-dollar increments.
- Turns alternate after each bid.
- If a player passes after the other has bid, the highest bidder wins.
- If both players pass without a bid, the character goes unsold.
- A player with $0 can take a character for free on their turn to fill a remaining slot.

## Character catalogue

Anime character artwork is looked up through AniList with Jikan as a fallback. Artwork is optional; the auction can continue if image services are unavailable.

## Current prototype limitations

- The room code is a lightweight access gate, not account authentication.
- The host triggers each reveal; the app randomly selects from the built-in character pool.
- The random selection is made by the host browser; Supabase validates and atomically records each revealed character to prevent repeats.
- Artwork lookup is optional and does not delay the start of an auction.
- For a public production launch, add authenticated player sessions, stricter row-level security, rate limits, duplicate prevention, reconnection handling, and server-side validation.


## Random character mode
The game uses a built-in pool of 61 characters: 30 Naruto characters, 29 Bleach characters, Saitama (One-Punch Man), and Levi Ackerman (Attack on Titan). Jujutsu Kaisen and Demon Slayer are excluded completely. No other One-Punch Man or Attack on Titan characters are included. The host reveals one random character at a time; the selected character is saved to the shared room state and excluded from future draws. Character artwork lookup is optional; if image services are unavailable, the round still starts and the character name/anime are shown.


## Updating an existing project
If you already created the `draft_rooms` table and `draft_action` function, run the complete current `supabase.sql` in Supabase SQL Editor after deploying these files. The script uses `create or replace function` and does not delete existing rooms. Back up important data before changing a live project.


## Superhero Draft

Choose Superhero Draft when creating a new room. Each player starts with $20 and five ability slots. The host reveals one random ability per round from a pool of 33 original generic superpowers. Players bid using the same auction rules as Anime Draft. The final screen shows each player’s superhero concept and all five acquired abilities. There is no automated strength ranking, canonical power comparison, or battle simulation.


## Игра с ботом
На главном экране выбери режим (Anime Draft или Superhero Draft) и нажми **«Играть с ботом»**. Онлайн-комнаты и игра с другом работают по-прежнему через Supabase. Бот играет локально в этом браузере: комната и ходы не записываются в Supabase. Его ставки меняются от раунда к раунду; он может рано сбросить торги или побороться за карточку. Для выхода нажми «Выйти из комнаты».


Custom character portraits are stored in the repository root (not an images folder): `kaname-tosen.webp`, `kenpachi-zaraki.jpeg`, and `sosuke-aizen.webp`. The app references these root-relative paths.
