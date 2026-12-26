# Changelog

## 2.0.2 — Gym replay compatibility

- The desktop app and web player now use the same bundled combat rules. The JSON configuration editor is available only in development builds. Existing files stay on disk. Community egg, capture, rarity and raid boss settings remain supported.
- New gym replays record each fighter's moves, ultimate and behaviour for every round. The web player can recover older Dragapult replays when the entire series passes verification.
- Improved recovery from delayed confirmations, blocked browser workers and damaged sprite caches. Pokémon sprites and type icons now load from the portal's static assets.
- Update the streamer app and reload the web page. Use Retry playback to check a saved battle without spending another life.

## 2.0.1 — Regional mastery

- Earn a regional Master title by collecting every badge and winning all eight distinct rematches. Regional progress now shows both halves. Regional Pokédex titles are now Collector titles.
- Only lost series cost a life. Each community grants ten lives per day. First badge wins award 3 TP and the first two daily rematch wins award 5 TP each. Extra wins still count for achievements. Reset is at 00:00 UTC.
- Gym teams use revised tactics, held items, move selections, training and battle behaviours. Rematches combine three badges, rotating teams and a Mega Evolution.
- Updated synergy and multi-hit balance in stream and gym battles, plus clearer move descriptions. Added Rocky Helmet and permanent Exp. Share.
- Improved gym replay loading and caching, ornament selection, source visibility controls and bulk Ball purchases.
- Streamers should update the desktop app to use the new rules. Existing balances and previous replay rules are preserved.

## 2.0.0 — Big Update

- Challenge 72 gym leaders across nine regions in best-of-three web battles. Choose a saved team, earn badges and take on level 50 rematches.
- Replay Normal mode to complete the optional Fair Challenge achievements. Battle levels adjust automatically without changing your collection.
- Switch between three saved teams and review your lineup before challenging a leader.
- Track achievements, prestige, badges and community standings on your trainer card and progress pages. Use `!top` in chat to see your prestige position and `!medallas` or `!badges` to check your badges.
- Each permanent ornament costs 10 TP. Tap a holiday thumbnail to animate it and claim all eight gifts together.
- Returning trainers receive a one-time catch estimate based on their existing collection and recorded catches. Each 10 natural catches earn 1 TP.
- Check profile sync time, browse Help by topic and inspect gym teams while the streamer app is offline.
- Claim four Christmas and four Hanukkah ornaments for free from December 5 through 31 (Lima time) and keep them year-round. Eight new permanent ornaments include swirling water, petals, embers and a TempoVTuber scene. Compatible collections download from GitHub without an app update and remain available locally once saved.
- Separate main navigation from section tabs for easier use on phones.
- Improve synchronization and recovery after disconnects and protect against duplicate rewards and purchases.

## 1.3.34

- Reward every participant when a raid boss is defeated, regardless of damage dealt or difficulty.
- Allow every participant to attempt the boss capture when enabled.
- Add How to play to the signed-in portal navigation.

## 1.3.33

- Add a permanent Kick chat fallback for connected communities while keeping the official webhook available.
- Publish privacy and code-signing policies and a workflow for verified Windows build provenance.

## 1.3.32

- Expand the last-winner badge to display long viewer names and their full streak.

## 1.3.31

- Sync direct grants, candy evolution and wheel rewards immediately while keeping passive summon rewards batched.
- Restore verified Kick webhook delivery by default.
- Use one Start/Stop button, flush pending progress on stop, and keep local overlay and audio settings editable during play.

## 1.3.30

- Stop an active or paused game from the app, edit rules and shop prices, then start a fresh session in the same window.

## 1.3.29

- Save all four battle slots, including their attacks and held items, in one portal operation.
- Allow repeated Pokémon with independent attacks per slot and preserve drafts while switching slots.
- Revalidate portal assets on navigation so browsers load the current editor.

## 1.3.28

- Export local gameplay and web synchronization analytics as JSON Lines.
- Install verified Windows updates at startup. Running sessions continue until closed.

## 1.3.27

- Use the standard damage formula for direct raid hits and protect defenders against full-health knockouts from one direct attack.
- Let raid bosses close into attack range or hit another valid opponent when their current focus is immune.

## 1.3.26

- Edit shop prices and gameplay rules while the game is stopped. Publish the saved settings when play starts.
- Keep manual encounters and battles available during play.

## 1.3.25

- Deliver portal gameplay, shop receipts, and device status through events.
- Batch passive progression and publish the overview on the first Start of each session.
- Reuse expired web capture records and give automatic encounters a configurable ten-minute minimum.
- Show duel streaks in the stream overlay and award a 0.25% summon money and XP bonus per star.
- Add local SQLite community backups and remove the web shiny sound request.

## 1.3.24

- Let viewer battles continue until one fighter or team remains.
- Gift Pokémon through the desktop Administration panel.
- Announce Raw Mega Stone raid drops in Legendary Rewards and show each notice for ten seconds.


## 1.3.23

- Remove the raid damage penalty for groups below the recommended viewer count.
- Lower raid boss Defense and Special Defense by 15% while retaining the existing HP budget per raid.
- Require each viewer to deal at least 5% of the boss's maximum HP across their Pokémon to earn raid drops.
- Set Raw Mega Stone drop rates to 5% on Easy, 12% on Normal and 20% on Hard.
- Show Raw Mega Stones and their quantity in the portal's Consumables inventory.

## 1.3.22

- Let Pokémon perform ultimates simultaneously while other fighters continue to act.
- Resume charging after each ultimate ends. Each use increases that Pokémon's recharge time by 20%, up to 80% extra per battle.
- Fix raid bosses stalling while players chain ultimates.

## 1.3.21

- Give all Pokémon unlimited PP during raids, including attacks, healing, support and ultimates. Keep move cooldowns and ultimate charge.
- Reduce raid overtime enrage to 2% of base damage per second and show the actual bonus in the stream overlays.

## 1.3.20

- Let raids continue past their configured timer. The boss gains 5% of its base damage per overtime second.
- Keep raid previews out of Home.

## 1.3.19

- Reduce starting HP for all raid bosses by 32.5% while keeping viewer scaling.
- Choose a difficulty for live raids from Home.
- Start sequential 4v4 duels from Home and remove the wheel placeholder.


## 1.3.18

- Keep all 50 raid bosses giant across their available animations, including Mega and Gigantamax forms.
- Make raid bosses immune to knockback, forced movement and immobilizing effects while keeping taunts.


## 1.3.17

- Balance Normal raids for five viewers with four prepared Pokémon each, without armor.
- Break Hard raid armor after 48 damaging hits and increase the pressure on tanks and healers.
- Reduce combat processing and smooth position updates in OBS.
- Deliver Legendary Rewards test alerts to connected browser sources.

## 1.3.16

- Christmas defaults to December 5–31 on the public portal and in communities without a saved preference.
- The app publishes the community's holiday preference on startup, including while paused, and only allows edits while the game is paused or stopped.
- Adds the guest language switcher, separates the Delibird lane from navigation, and fixes the winter background and help spacing.


## 1.3.15

- Adds a local Legendary Rewards browser source for confirmed egg hatches and Lucky Ball prizes, with a direction selector and queued preview.
- Publishes each community's December 5–31 holiday preference using the existing shop connection. Decorations are served as static assets and animated by the browser.


## 1.3.14

- After matching direct and webhook delivery of a Kick command, the updated app removes only that broadcaster's chat webhook using the Kick API.
- The app remembers direct delivery on restart, skips the Kick events polling loop, and records migration and connection failures locally.
- Running with --sc-kick-webhook-only restores that channel's chat webhook if a streamer needs to switch back.


## 1.3.13

- Opens the popout of the linked Kick channel automatically when the game is active and verifies direct delivery against the webhook before processing commands.
- Matches a Kick message across both delivery paths and saves processed IDs with game progress.
- Checks a bounded chat history after a reconnect and limits recovered captures to the active encounter.


## 1.3.12

- The app processes recognized Twitch and Kick game commands and ignores conversational chat.
- The Kick webhook drops ordinary chat before storing messages or notifying the app.
- An opt-in local Kick popout diagnostic compares received commands without executing them.

## 1.3.11

- The portal wakes the streamer app when a purchase or game command enters its queue. Full batches drain immediately and reconnects catch up on pending work.
- Verified Kick command webhooks wake the app. Ordinary chat activity is collected in the background, with periodic recovery if the connection drops.
- Existing hosts without the event channel continue to use the compatible HTTP fallback.


## 1.3.10

- Manual wild spawns neither advance the automatic event cycle nor reset its wild encounter timer.

## 1.3.9

- Streamers can grant Pokédollars to a viewer from Administration.
- The manual wild spawn button replaces the current encounter with a new weighted roll.

## 1.3.8

- Added Flame Orb and Pocket Stomach to supported community shops. Flame Orb and Toxic Orb sustain their respective statuses while equipped.
- Added Trickster as an ability option for selected Dark-type evolution lines, with existing status moves added to their learnsets.
- Paralysis can coexist with sleep or freeze, poison and burn. Hard control retains its shared resistance and recovery window.

## 1.3.7

- Vitamin points are shared by an evolution line. Each evolution can save its own battle stat allocation.
- Existing allocations remain the default for each evolution until the player saves or resets it.

## 1.3.6

- Added Lucky Ball to the community shop with single spins and batches of five or ten.
- Streamers can set the price and choose the Cyan Dragon or Golden Classic skin in Shop settings.
- Lucky Ball rewards include items, Pokédollars, extra spins, and eggs that can be opened later in the shop.
- Orders keep the same outcome on retry. The app limits the number of spins processed per order and carries over unused free spins.

## 1.3.5

- Process incoming Kick and Twitch commands independently from slow bot replies.
- Report slow and failed chat operations privately with timing and error codes.

## 1.3.4

- Rotate all 50 raid bosses with individual stats, moves and viewer recommendations for Easy, Normal and Hard.
- Roll a hidden +5–20% starting HP bonus. Hard armor opens when allies strongly heal damage dealt to defenders.
- Show raid difficulty in OBS and scale configured rewards to half, base or double. Raw Mega Stone rolls independently at 10%, 20% or 50%.
- Use combat mechanics for web move descriptions and keep the four elemental Dragon Auras.

## 1.3.3

- Restored all 57 regional forms in the Windows catalog so owned forms can be summoned, including Galarian Ponyta.
- Windows builds now reject a catalog missing any supported regional form.

## 1.3.2

- Discover secret team synergies in battles through on-screen messages and visual clues.
- Added elemental Dragon Auras, new positioning combos, piercing projectiles, and elemental reactions.
- Boss raids now include all participating viewers in one battle. Battle Royale keeps its existing pools.
- Evolution lines share move availability and recommended battle roles. The team editor shows learned moves, and standard moves can be unlocked directly with Pokédollars.
- Improved move pagination, the web companion card, and hazard coverage across Pokémon families.

## 1.3.1

- Include TikTok LIVE (Beta) in the standard Windows build with channel pairing, chat commands, and a scrolling notices source.
- Add TikTok sign-in, optional chat-progress linking, platform logos, and LIVE links to the portal.

- Restore earlier learnset choices while keeping the new moves, combat changes, and anatomy restrictions.
- Keep move pagination visible and stable when changing pages.
- Refresh stock combat JSON from 1.3.0 while preserving custom edits.

## 1.3.0

- Review the National Pokédex and regional forms with revised move progression, battle roles, and ability options.
- Rebalance move power, defense, status damage, and cooldown reduction. Add Spinda’s Chaotic Dance, Magnetism, and new movement options.
- Refresh the desktop dashboard, event settings, and viewer portal. Add bulk purchases for TM Disks, Ability Capsules, and Challenge Tickets.
- Back up existing game-data JSON files once, then install the new defaults. Use **Settings → Data** to restore a backup or load the bundled defaults again.

## 1.2.14

- Add Support to the web vitamin training editor and apply its allocated points in battle.

## 1.2.13

- Keep unavailable TM buttons disabled when editing active moves in the Pokédex or team editor.
- Let the desktop app play a configurable MP3 when the Wheel of Fate appears.

## 1.2.12

- Show OBS source dimensions and add a safe preview for each Wheel of Fate outcome.
- Start a live wheel from Events. Raise the cash prize to 50,000 Pokédollars, reduce the level-loss odds, and mark each sector with a reward icon.
- Show the Aurora Ticket sprite and chat instructions for Challenge Tickets in the shop and inventory.

## 1.2.11

- Let Vine Grip finish pulling its target before the root holds it in place.

## 1.2.10

- Organize moves by combat category and put TM unlocks next to level-up moves. Give each battle team slot its own editor and equipment icon.
- Keep the live player anchored on phones in landscape and restore the ancestral TM icon.
- Rebalance level-up moves and TMs. Add long-range physical attacks, TM pulls and true damage against defense on select moves.
- Add raid boss takeoffs and cap combined defensive mitigation at 50%.
- Restore compatibility with older Windows updaters and accept both supported archive layouts in new installations.

## 1.2.9

- Give all 50 raid bosses giant sprites, six regular moves plus their ultimate, and a shared combat stat budget.
- Improve raid and royale movement and normal dashes. Expand the reach of group healing.
- Show the next event in the knockout OBS overlay and add a separate Wheel of Fate overlay.
- Add Challenge Tickets and viewer duels that pause the schedule and keep the existing catch window open.

## 1.2.8

- Add four-Pokémon viewer teams, consecutive team duels, royale pools and staged raids.
- Make raid stages 30-second fights with focused boss strikes, chip-damage area attacks and rewards for eligible viewers in each stage.
- Add stackable stat drops, up to six 5% stages, and Erosión de Guardia. Add faster heals, Support scaling, damage-class screens, Golden Sanctuary and new tactical effects.
- Update Mega base-stat gains and add Mega Lopunny's raid signature.
- Expand the offline viewer battle simulator with seeded replays, raid formations, adjustable speed and smoother rendering.

## 1.2.7

- Add Mega Evolution, a local animation preview, 42 Mega forms with PMD sprites, and configurable Mega raid drops.
- Add Mega Stone crafting, an elemental gem shop, and configurable Mega abilities and stats.
- Add moveset-based team behaviours, improve support positioning, and expand tactical combat and status interactions.
- Keep automatic encounters moving when a royale or raid is waiting for players.
- Improve combat effects and keep the names of tall summoned Pokémon visible in the OBS overlay.

## 1.2.6

- Keep combat and projectiles moving during ultimates and improve motion between overlay updates.
- Increase boss attack range, prevent boss knockback and show the Dynamax HP total. Raid HP multipliers now extend survival against percentage damage. Large parties deal less damage per hit to the boss. Bosses can escape crowded corners, allies spread out in raids, and ultimate casters glow cyan.
- Show the last three knockouts with Pokémon portraits and the winner’s name in a dedicated OBS browser source, with adjustable size and the last team winner shown between battles. Show only the boss HP bar during raids. Preserve the configured Dynamax scale using the standing sprite.

- Configure a drop chance for each raid reward.

## 1.2.5

- Keep gameplay activity in Play on the Web and remove the separate viewer log and bot announcements.
- Push wild encounters to the portal over WebSockets, with slower checks while viewers are idle.
- Show item descriptions on click and ability effects directly on Pokémon cards. Edit movesets from the team page.
- Improve battle visuals, team collision and boss movement. Give Blastoise cannon attacks and a dodgeable geyser line, and scale boss HP by each participating viewer.
- Add bulk Vitamin Complex use and reversible training allocations with confirmed saves. Preserve existing DNA training when upgrading.
- Share levels and training for regional evolutions that start from the same base, including Exeggcute and both Exeggutor forms.

## 1.2.4

- Add team battles, configurable Dynamax raids, live event controls and a headless balance simulator.
- Expand editable species, move, ability, egg and encounter data.
- Add Shiny Dust, one-level rewards for duplicate catches and eggs, and battle damage indicators.
- Improve the live portal, party cards, shop feedback and item descriptions.

## 1.2.3

- Refresh stale overlay catalogs, retry failed sprite requests and use a loaded idle or walking sprite while other animations load.

## 1.2.2

- Fix a desktop startup error in the administration form that left the window blank.

## 1.2.1

- Add five hatch presentations and a 0.001% chance of a first-stage Legendary Pokémon per egg. Restrict ordinary eggs and wild encounters to first stages.
- Unlock regional evolutions from their normal predecessor when it lacks a regional form, with independent post-unlock progression.
- Share the active companion, candy use, game cooldown and encounter catches across linked Twitch and Kick identities and the web portal.

- Add 57 regional Pokédex entries across Alola, Galar, Hisui and Paldea, with independent collection keys, move pools and battle stats.
- Add a web administration console restricted to verified Twitch and Kick community owners.

- Deduplicate shop submissions and retries, show unseen Pokédex additions, and reconcile verified Twitch/Kick identities without deleting their albums.

- Recover purchases with fractional egg XP, isolate invalid receipts, expire stalled orders, and limit repeated purchases.
- Keep concurrent OAuth sign-in attempts separate and log the stage of provider failures.
- Add a local streamer administration tab for grants, wild encounters, and battles.

## 1.2.0

- Add configurable Poké Eggs with four hatch effects and the Legendary Tracker, usable from the web or with `!legendaryticket`.
- Show Rare Candy and Legendary Tracker quantities in the portal’s Consumables pocket.

- Add Ditto’s battle copy, Zorua and Zoroark’s Illusion, and equipment-driven forms for Arceus, Genesect, Silvally, Zacian, and Zamazenta.

- Add 15 battle-form species with normal and shiny sprite support, more than 20 passive abilities, and six additional held items.
- Add Pay Day and Make It Rain rewards on completed moves and two sequential Dreepy shots for Dragon Darts.
- Let streamers choose, preview, and reset a shiny encounter sound. Add optional shiny audio to Play on web.

- Add Pickup for selected route Pokémon, Poison Heal, Toxic Orb, Quick Claw, and Damp Rock.
- Award battle XP as a configurable percentage of the winner’s level span, once per victory.

- Use a light blue summon XP bar, center action feedback on phones, and let streamers set Pokédollars awarded per battle win.

- Sell Master Balls for 500,000 Pokédollars by default, with a configurable shop price.

- Keep community navigation available in Help and Live, add an All regions Pokédex filter, and organize the shop by item type.
- Let viewers replace their active companion from either platform, add inventory command aliases, and provide separate chat controls for bot messages.

- Reserve Legendary, Mythical, Ultra Beast, and Paradox Pokémon for ultra-rare encounters with a distinct overlay effect.

- Add a live portal feed for automatic bot announcements and let streamers mute those announcements in Twitch and Kick chat.

- Active summons have a 0.01% chance per completed minute to find a Master Ball. It appears in inventory and is available with `!catch master`.

- Make shop quantities visible on every connection state, add persistent portal navigation and an Unlocked Pokédex toggle, and let streamers customize catch percentages.

- Add bulk Poké Ball and DNA Booster purchases with live order, wallet, and inventory updates.
- Add Twitch and Kick players to the Live portal, with signed-in controls for catching, summoning, withdrawing, and using Rare Candy.
- Support `!poke web` and apply counted Rare Candy purchases to the active companion with `!candy` and `!caramelo`.
- Pause game actions and passive summon rewards during battles. Show XP progress outside battle and announce new evolutions.
- Balance catch rates by species difficulty and add a caught-only Pokédex filter.

## 1.1.2

- Command cooldowns are independent in Twitch and Kick. Encounter and battle announcements are sent to both live chats without waiting for either platform.

- The viewer activity log shows the ball spent and the remaining count after each catch attempt.

- Twitch and Kick send game announcements and replies as the shared @streamcompanionsbot account. The Bot tab includes a moderator command and a send test for both platforms, with clearer Kick delivery errors.

## 1.1.1

- Send chat replies and announcements through a linked Twitch bot or the Kick app bot. The broadcaster account is never used as a fallback.
- Add test buttons in the Bot tab to confirm delivery and sender identity.
- Active companions earn a configurable amount of Pokédollars per minute and continue gaining XP without chat activity.
- Enforce a five-second command cooldown. Catch replies show remaining balls and `!balls` lists the types you own.
- Queue manual battles with a one-minute countdown. An active encounter can finish before the battle, and new encounters resume on a fresh timer.
- Show purchase confirmations and failures automatically in the viewer portal.
- Fix Windows update validation when Electron represents an ASAR archive as a folder. Users on 1.1.0 need to download this corrected build once.

## 1.1.0

- Streamers can play in their own channels. Gameplay commands require the channel to be live and have a three-second cooldown per viewer.
- New viewers receive a random starter. Existing viewers with an empty collection can also claim one using `!poke join`.
- Wild encounters announce the standard Poké Ball catch chance. Streamers can set legendary encounter odds from 0% to 100%, with a default of 0.01%.
- The portal shows live channels and a personal activity log. The desktop app shows recent chat, encounter history, and separate OBS preview links.
- Kick replies use the app bot identity. Twitch replies can use a separate authorized Twitch bot account.
- Streamers can reset their own community's registrations and progress after confirming. Viewers can rejoin afterward.
- The Windows app can download and relaunch a newer release. Install 1.1.0 manually once if upgrading from 1.0.0.

## 1.0.0

First public Windows x64 release. [Downloads and setup](https://github.com/Only4Dev/StreamCompanions/releases/tag/v1.0.0)

- Create a community with Twitch or Kick, and optionally link both channels. Play through either chat. Linked accounts share progress within the same community.
- Catch wild Pokémon, collect normal and shiny variants, and summon companions. Evolution forms unlock automatically and share experience within the line.
- Add browser sources for wild encounters and companions in OBS or Streamlabs. The companion source also shows idle battle royale rounds and offers a compact 1920 × 550 layout.
- View the Pokédex and inventory, manage move sets and held items, and shop in the bilingual viewer portal.
- Buy DNA Boosters from a Pokémon's Dex card. Each evolution line shares its booster count, including normal and shiny variants.
- Run the portable app without an installer. The Windows ZIP includes the sprite catalog and credits.
- Check for stable updates at startup or from **About**. Download and install new builds from GitHub Releases.
