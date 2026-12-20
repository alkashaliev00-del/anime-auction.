# Anime Auction Draft — Mobile Edition

A mobile-first, two-player anime character auction draft. Players can join from different countries using a six-character room code. The character search uses the public Jikan API (MyAnimeList data). Live room state is synchronized through Supabase Realtime.

## Features

- Mobile-first responsive interface (Safari / Chrome).
- Private two-player rooms with a shareable six-character code.
- $20 budget and five roster slots per player.
- Alternating auction turns: bid or PASS.
- Automatic budget deduction and roster tracking.
- Search characters from a broad anime catalogue through Jikan.
- Live updates between both phones.
- Final team screen.

## Important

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
2. One player creates a room and shares the six-character code.
3. The other player enters their name and the room code.
4. The host starts the draft and searches for the first character.
5. Players alternate turns. On your turn, raise the bid using +$1, +$2 or +$5, or choose PASS.
6. If the opponent passes after a bid, the highest bidder wins the character and pays the bid.
7. The host selects the next character. Repeat until both teams have five characters.
8. Compare the completed teams.

### Auction rules in this version

- Both players start with $20 and five slots.
- Bids are whole-dollar increments.
- Turns alternate after each bid.
- If a player passes after the other has bid, the highest bidder wins.
- If both players pass without a bid, the character goes unsold.
- A player with $0 can take a character for free on their turn to fill a remaining slot.

## Character catalogue

Character search is powered by the public Jikan API. Search by character name (for example, `Ichigo`, `Naruto`, `Gojo`, `Luffy`, `Aizen`). Search availability and images depend on the upstream API. The catalogue is broad but not guaranteed to contain every character.

## Current prototype limitations

- The room code is a lightweight access gate, not account authentication.
- The host chooses which character appears next.
- Character duplicates are not yet blocked automatically.
- The host is responsible for selecting the next character and ending the draft.
- For a public production launch, add authenticated player sessions, stricter row-level security, rate limits, duplicate prevention, reconnection handling, and server-side validation.


## Random character mode
The game now uses a built-in pool of 180 characters (30 each) from Naruto, Bleach, One-Punch Man, Jujutsu Kaisen, Demon Slayer, and Attack on Titan. The host reveals one random character at a time; the selected character is saved to the shared room state and excluded from future draws. Character artwork is fetched as an optional enhancement from Jikan; if that image service is unavailable, the round still starts and the character name/anime are shown.
