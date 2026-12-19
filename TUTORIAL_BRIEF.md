# Animated How-to-Play Tutorials: Voice Chat Brief

## For the Claude reading this

You're helping Jack write step-by-step tutorial scripts for his party games, in a voice chat. He's built 23 multiplayer phone games (players join a room on their own phones and play together in person). Each game is getting a short animated walkthrough that teaches the rules. The animations are already built for one game (Fishbowl, below). Your job is to nail down the *script* for each other game. A separate Claude (in his codebase) will turn your scripts into animations.

**How to run the conversation**

1. This is voice. Keep turns short. Ask one question at a time.
2. Go one game at a time. Ask Jack which game to start with, or suggest one from the list.
3. The rules below are current and confirmed by Jack; don't re-check them. If something comes up that they don't cover, ask him before scripting it.
4. Then draft the steps out loud, one or two at a time, and let Jack react. Push for clarity: if a step has two ideas, split it. If a step is obvious, cut it.
5. When Jack says a game is done, read back the final step list briefly, then move on.
6. At the end (or whenever Jack asks), output **all finished games** in the exact format under "Output format". That's what he'll paste back to the codebase Claude.

---

## How the tutorials work

1. A tutorial is a sequence of **steps**, typically 5–9. The player taps **Next** to advance; nothing advances on its own.
2. Each step has a **scene** (a small animation, about 300×230 points on a phone) and a **caption** (1–2 short sentences right above it).
3. The scene's animation plays once when you arrive at the step. When it ends, Next lights up with one soft pulse and a small Replay appears.
4. Scenes are built from simple mock pieces of the real game: phone frames showing a screen, round player avatars with initials (A, B, C…), speech bubbles, cards, score chips, team-colored labels, and simple props (a bowl, a board). Not illustrations or real people.
5. It fills the screen wherever How to play opens (the hub, the lobby, the in-game menu) and replaces the written rules.

**Jack's look-and-feel rules (2026-12-19)**

1. An element looks the same and sits in the same place on every screen of a tutorial. No phone frame: things float on the game's color.
2. You (or whoever sits out) is top right; players working together are clustered bottom left.
3. A hand is all its player's color. It drags a card from between the middle and the bottom right corner, and touches the exact middle only to tap ↻.
4. When everyone presses a button, show every hand doing it, at different spots and times.
5. A hand that's finished fades away right where it is. Nothing moves unless the move means something.

**What made Fishbowl's version clear (lessons from the first draft)**

1. **One idea per step.** The first draft crammed several ideas into some steps and auto-advanced. Jack found it "just okay."
2. **Label who's who inside the scene**: "You", "Your team", "Only you can see it". Secret information must be shown as secret.
3. **Use concrete examples** ("Taylor Swift", "Pop star, did the Eras Tour…"), not abstractions.
4. **Show the actual phone gesture** when there is one (swipe right / swipe left, tap, drag).
5. **Where variants of one rule exist** (Fishbowl's three rounds), show them side by side on one step rather than three near-identical steps.
6. **End with how you win** (or, for no-winner games, how it ends).
7. **Keep each scene to 2–3 things.** The caption does the explaining; the scene shows the motion.

---

## Output format

For each finished game, output exactly this (plain text or markdown is fine):

```
## <Game name>
Players: <count>   Teams/roles: <e.g. Boys vs Girls / hidden roles / none>
Confirmed rule changes: <anything Jack corrected vs. the rules below, or "none">

1. Caption: <1–2 short sentences, what the player reads>
   Scene: <what's on screen and what moves. Name who's shown (You, your team, the other team, everyone), what each phone shows, what's secret, and the example words used>
2. Caption: ...
   Scene: ...
```

Captions are written for players: second person, plain words, no jargon. Scene notes are written for the animator: specific about what moves and what each person can see.

---

## Worked example (finished): Fishbowl

Players: 4+   Teams/roles: Boys vs Girls
Confirmed rule changes: none

1. Caption: Before the game, everyone secretly writes a few clues: people, places, things. They all go in the bowl.
   Scene: Three avatars (A, B, C) at the top, a bowl at the bottom. A paper slip appears under each ("The Moon", "Elvis", "Pizza") and drops into the bowl.
2. Caption: Everyone splits into two teams.
   Scene: Six avatars slide into two columns under orange "Boys" and fuchsia "Girls" labels.
3. Caption: On your turn, your phone shows you a clue from the bowl. Only you can see it.
   Scene: One phone, header "YOUR TURN · 0:45". "Taylor Swift" pops onto the card. Label: "🔒 Only you can see it".
4. Caption: Get your team to say it. Fit in as many clues as you can before the timer runs out.
   Scene: "You" avatar with a bubble: "She's a pop star who did the Eras Tour…". "Your team" avatars answer: "Taylor Swift!"
5. Caption: When they get it, swipe right. Your team scores a point and you get the next clue.
   Scene: Phone card swipes right, revealing green "✓ CORRECT"; finger shows the gesture; "Next clue: The Moon" slides in. Boys score ticks 0 → 1.
6. Caption: Stuck? Swipe left to skip. The clue goes back in the bowl for later.
   Scene: Card swipes left revealing "SKIP ✕"; the "Photosynthesis" slip flies from the phone into the bowl.
7. Caption: The same clues come back for three rounds, and each round has a tougher rule.
   Scene: Three rows: 1 Describe it ("Pop star, did the Eras Tour…"), 2 One word ("Swifties!"), 3 Act it out (dancing emoji, no words).
8. Caption: The team with the most points after all three rounds wins.
   Scene: Final scores, Boys 14 (highlighted, trophy) and Girls 11.

---

## The games

Grouped as they appear on Jack's game hub (easiest first). These rules come from the live games on games.jackbrannen.com (rewritten in plain words, checked against the code on 2026-11-01). They leave out things a tutorial doesn't need: pausing, timers, what happens when someone leaves, and fixing scores from the menu. Everything is on players' own phones in the same room; "out loud" means spoken in the room, not typed.

There are no open questions left.

### Easy Peasy

#### Typecast
3+ players · Cooperative, one group score
1. Everyone casts at the same time, each on their own phone. You get a handful of random words and the names of the other players (your own name can be there too).
2. Drag one word onto each name: whoever that word fits best. You get twice as many words as names, so some words get left out.
3. Then the group looks at one person's casting at a time. Together, on one shared board, everyone drags the words that person used onto the names they think that person chose. The caster watches silently.
4. When everyone taps Ready, the real picks are revealed. The group scores a point for every word on the right name.
5. At the end you see your total out of all possible matches, with a rating from Telepathic down to Total strangers.
Detail: with exactly 3 players, the room can first add a name of someone not playing (an absent friend, a fictional character), up to 4 names in all.

#### So Clover
2+ players · Cooperative, one group score
1. You get 4 keyword cards. Each card has a word on every edge.
2. Drag the cards into the 4 slots of your clover and turn them so the words you want face outward. Each leaf of the clover sits between two of those outward words.
3. Write one clue on each leaf that links its two words (e.g. "Ocean" and "Pepper" → "Salt"). A clue can't be one of your keywords. Nobody sees your board while you write.
4. Then the boards are solved one at a time. Everyone except its author sees only the clues and the loose cards, and drags and turns the cards together on one shared board.
5. Each card in the right slot, turned the right way, scores 1 point. All 4 right on the first try scores 5.
6. If some are wrong, the right ones lock in and you get one more try at the rest.
7. At the end you see the team's total out of the points possible.

#### Nominations
6+ players · Individual scores
1. Everyone writes a superlative, like "Most likely to survive a zombie apocalypse" or "Best road-trip DJ". Avoid ones with an obvious answer for this group.
2. Every superlative is argued by two players: one telling the truth, one bluffing.
3. You're dealt someone else's superlative and choose your role. Truth-teller: you pick who it really fits best. Bluffer: the game picks a person for you to argue for, and you score double.
4. You're also the second speaker on another superlative, where the other player chose first, so you get whichever role they didn't take. You pick who it fits ahead of time, in case you end up the truth-teller.
5. Each round, both speakers argue their person out loud. Everyone else votes on who's bluffing.
6. Scoring: voters get 1 point for spotting the bluffer. The truth-teller gets 1 point for each voter who spotted the bluffer. The bluffer gets 2 points for each voter they fooled.
7. After the last superlative, the highest score wins.

#### First to Worst
3+ players · Cooperative, one group score
1. Everyone writes 5 things (the Theme setting can ask for good things or bad things). They're dealt out so everyone holds 5 words written by other people.
2. Secretly drag your 5 words into order, from first (best) to worst, and lock it in.
3. Then each player's ranking gets its own round. Everyone else works together on one shared list to rebuild that player's order. The ranker stays quiet.
4. The real ranking is revealed. Each word in the right spot counts as Right, every other one as Wrong.
5. After every round, the group wins if there are more Rights than Wrongs.
Variants: With Personal words, you write your words for specific players (each box says who it's for). Would you rather mode: you write 5 would-you-rathers, each player just picks a favorite, and the group guesses the favorite.

#### Overboard
4+ players · No points, no winner
1. Everyone writes one question, a short hint about its topic, and how deep it goes, on a scale from Splash pad (light) to Ocean floor (deep).
2. Then everyone shares one board showing only the hints, colored by depth. Nobody ever finds out who wrote which question.
3. Together, drag a hint onto each player to decide who answers what. Nobody can get their own question.
4. Everyone taps Ready. Any change to the board un-readies everyone.
5. Go around the room, shallowest first. Each person reads their question and answers it out loud.
6. While they answer, everyone taps emoji reactions as often as they like; they float up on every screen.
7. At the end you see every question and how many reactions each answer got.

#### Exquisite Corpse
4–12 players · Cooperative drawing, no points
1. Everyone starts their own drawing at the top of their canvas.
2. Then drag the fold line. Everything above the fold is hidden from the next player; they only see the strip below it.
3. Each round, you get someone else's drawing. You see only that strip, at the top of your canvas, and carry the drawing on below it. Then set your own fold for the next person.
4. This repeats until everyone has added to every drawing once.
5. At the end, each drawing is revealed layer by layer, stitched together at the folds. You can save any of them as an image.

#### Mr. White
4–12 players · Hidden impostor
1. Everyone gets the same secret word except one player, Mr. White, who gets a similar but different word (e.g. everyone has "Coffee", Mr. White has "Tea"). Mr. White isn't told they're Mr. White.
2. Go around and each say one true thing about your word, without saying the word.
3. Then discuss who might be Mr. White. When someone is accused, everyone raises a hand to vote. Half or more eliminates them.
4. Everyone finds out whether they were Mr. White. If not, play another round of statements. Eliminated players can give advice but don't vote.
5. If Mr. White is caught, they get one guess at everyone else's word. A correct guess steals the win.
6. The group wins by catching Mr. White before they guess the word. Mr. White wins by guessing it, or by surviving until only 2 players are left.

#### Copycats
4+ players · Individual scores
1. Everyone is assigned one other player and writes them a personal question with a specific answer ("What was your first car?"). Everyone asks one question and gets asked one.
2. Each question gets its own round. The person asked answers truthfully.
3. Everyone else writes a fake answer that sounds like that person would say it. The person asked watches the fakes come in and stays quiet.
4. All the answers are shown without names. Everyone except the person asked votes for the one they think is real.
5. Scoring: find the real answer, 2 points. Each vote your fake gets, 1 point. Write the same fake as someone else, a bonus point each. Write exactly the real answer, and it counts as finding it.
6. After everyone has been asked, the highest score wins.

#### The Game of What
4+ players · Individual scores
1. Everyone writes one open question that invites funny answers ("What's the worst thing to hear from your pilot?").
2. Each question is played in turn. Everyone except its author writes an answer.
3. The answers are shown without names. Everyone, including the author, votes for their favorite (or None of the above). You can't vote for your own.
4. Every vote is 1 point for whoever wrote that answer. Identical answers are shown once, share their votes, and each writer gets a bonus point.
5. After every question, the highest score wins.

### Medium Schmedium

#### Word Birds
4+ players · Boys vs Girls
1. Each round is one boy against one girl. Everyone else watches and judges.
2. Both players tap I'm ready, and after a 3-second countdown, 3 to 6 cards appear: letters you must use, and red letters you can't use.
3. Sometimes there's a reverse card: then it flips, and you must use the red letters and avoid everything else.
4. Race to be first to shout out one real word that uses every required letter and none of the forbidden ones. Nothing is typed; the room judges whether it counts.
5. Stuck? Either player can ask for new letters, if the other player agrees.
6. Anyone taps Round done and picks the winner. If the room agrees, the winner's side gets 1 point.
7. After every matchup has been played, the side with the most points wins.

#### Things in Rings
3+ players · One Knower vs two teams (Boys and Girls)
1. One player is the Knower. They secretly write a rule for each of three overlapping rings: Red, Green and Blue (e.g. Red: "Things found in a kitchen").
2. Players never see the rules, only a vaguer hint for each ring ("Things in a room in your house").
3. The rings overlap into more zones: each pair of rings, the middle where all three meet, and the Outer zone around them for words that fit no ring. Tap any zone to see its hints and the words already placed there.
4. Everyone else writes 5 words. They're pooled and dealt into each team's hand.
5. On your team's turn, pick a word from your hand and the zone you think it belongs in. The Knower taps where it really goes.
6. Right: the word stays on the board, and your team can stop or keep going. Keep going is risky: a miss after that costs 2 new words instead of 1.
7. Wrong: the Knower moves it to the right zone, your team draws a new word as a penalty, and the turn passes.
8. The first team to empty its hand wins. If the team that went first empties its hand, the other team gets one last turn to tie.

#### Sound Board
4+ players · Boys vs Girls
1. Everyone writes 5 words or phrases you could make sound effects for. They go into one pool, and 9 go on a shared board.
2. On your side's turn, one player is It. It secretly picks 1 to 3 words from the board.
3. After a 3-2-1 countdown, It gets 4 seconds to make noises for them. No talking, no miming, just sounds.
4. It's side picks up to 3 words together on one shared guess and submits.
5. Every word starts at 1 point. Each word they found scores its value. Each word It picked that they missed, and each wrong pick, loses its value.
6. Found words leave the board and new ones replace them. After every turn, each word left on the board gains a point, up to 9, so old words get valuable.
7. The first side to reach the points target (a setting) wins.

#### Drawful
4+ players · Individual scores
1. Everyone gets their own secret prompt ("A cat at a job interview") and draws it on their phone. No letters or numbers.
2. The drawings come up one at a time. Everyone except the artist writes a fake title that sounds like it could be the real prompt.
3. The real title is mixed in with the fakes, without names. Everyone except the artist votes for the one they think is real.
4. Scoring: find the real title, 1 point, and the artist gets 1 point for each player who found it. Each vote your fake gets, 1 point. Write the same fake as someone else, a bonus point each.
5. After every drawing, the highest score wins.

#### What On Earth
3+ players · Individual scores (cooperative with exactly 3)
1. Each round, two players are Earthlings and everyone else is an Alien.
2. Only the Earthlings see a secret word. Everyone sees the translator card: a few random letters plus some blanks.
3. The Earthlings spell out the word using only the letters on the card, by saying a phrase out loud where each word starts with the next letter of the secret word. For "CAT": "Cows Are Tired." A blank stands for any letter, so that word of the phrase can start with anything.
4. The Aliens listen, take the first letter of each word, and guess the secret word out loud.
5. The Earthlings get three attempts at the same word, each with a new card that's easier: 1 blank, then 2, then 4.
6. When an Alien gets it, an Earthling taps Got it! and picks who guessed. Both Earthlings and that Alien score 3 points on the first attempt, 2 on the second, 1 on the third.
7. Everyone is an Earthling twice, with a different partner. The highest score wins. With exactly 3 players it's one shared score, aiming for a perfect 9.

#### Secret Phrase
4+ players · Boys vs Girls
1. Each turn, one side holds a secret phrase and the other side tries to guess it.
2. The game picks three people: a first and second answerer from the phrase side, and an official guesser from the guessing side.
3. The guesser asks the first answerer a question out loud. The answerer taps to see the phrase, then has to slip it into their spoken answer before time runs out, without being obvious.
4. The guesser asks the second answerer the same question, and they do the same.
5. The guesser says their guess out loud (their side can help them think), then taps to reveal the phrase.
6. Everyone votes whether the guess was right. If it was, the guessing side scores 1 point.
7. After the last turn, the side with more points wins.

#### Telestrations
4–12 players · No points
1. Everyone writes a sentence to start a chain.
2. Each round you get someone else's chain and see only the step before yours. If it's a sentence, draw it. If it's a drawing, write what you think it shows.
3. Steps alternate, sentence then drawing, until everyone has added to every chain once.
4. At the end, each chain is revealed step by step, so you can see where it went wrong. You can save any of them as an image.

#### Hearing Voices
3+ players · Boys vs Girls, or Collaborative
1. The board is a ring of 8 character cards (e.g. Alien, Barbie, British, Bored, At the Dentist) around an emoji in the middle.
2. On your side's turn, one player gives clues. Only they are told which character to be.
3. They say the emoji's name once, in that character's voice (e.g. "pizza" in a Barbie voice).
4. Their side taps the card they think it was, and the turn's submitter locks it in.
5. Right or wrong, a new emoji and a new secret character appear, with the same 8 cards, until the timer runs out.
6. Teams: points for right guesses and a penalty for wrong ones (set in the lobby); the side with more points wins.
7. Collaborative mode: everyone plays together, one turn each, +2 for a right guess and −1 for a wrong one, aiming for a high score.

#### Same Page
2+ players · Cooperative
1. Everyone gets the same 3 prompts, each with a letter (e.g. "A fruit, starting with P").
2. Privately write an answer for each, or shrug 🤷 to pass.
3. The answers are revealed. For each prompt, count how many people gave the same answer as someone else and set it with − and +. It takes at least 2 people to make a match, and separate groups add up: two say "Peach" and two say "Pear" is 4.
4. Add the three prompts together. Each round the group needs a target number of matches (a setting) to survive.
5. Extra matches go in the bank. If you fall short, the difference comes out of the bank. Run out and it's game over.
6. Survive every round and you win.

### Big Boys

#### Reverse Charades
4+ players · Boys vs Girls
1. Charades in reverse: one guesser calls out guesses while the whole rest of their side acts out the clue.
2. Before the game, everyone writes clues (people, places, things, phrases) that go into a bowl.
3. Each turn, the guesser faces their side. One teammate holds the phone, sees each clue, and swipes right when the guesser gets it (1 point) or left to skip. The other teammates see the clue too and act it out.
4. The Game style setting decides how the side acts, for the whole game. Catchphrase: say anything except the clue. Body cues: tell the guesser what to do with their body until they figure it out. Chain reaction: take turns saying one word at a time to build sentences.
5. When the timer runs out, the other side takes a turn. When the bowl empties, every clue goes back in for the next round.
6. After the last round, the side with the most points wins.

#### Codenames
4+ players · Red vs Blue
1. Each side has one cluegiver.
2. The board has 25 words. Only the cluegivers see which belong to Red, which to Blue, which are bystanders, and which one is the black card.
3. On your side's turn, your cluegiver says one word plus a number: how many cards it points to (e.g. "Ocean, 3").
4. The rest of your side taps the cards together, one at a time. You can make up to the number plus one guesses, and stop whenever you like.
5. Your own card: keep going. A bystander or the other side's card: your turn ends. The black card: the other side wins on the spot.
6. The first side to find all their cards wins.

#### Avalon
5–10 players · Hidden roles, good vs evil
1. Everyone secretly sees their role. Most are good (Loyal Servants of Arthur); a few are evil (Minions of Mordred).
2. Evil players know each other. Merlin is good and knows who's evil, but must keep it hidden. One evil player is the Assassin.
3. There are 5 quests. Each time, a proposer picks a team of the size shown on the quest track.
4. Everyone votes out loud to approve or reject the team. If rejected, the next player proposes. 5 rejections in a row and evil wins.
5. The approved team each secretly plays a card. Good players can only play Success; evil players can play Success or Fail.
6. The cards are shuffled and revealed, so nobody knows who played what. One Fail fails the quest (quest 4 with 7+ players needs two).
7. Three failed quests and evil wins. Three successful quests and good almost wins, but the Assassin then names one good player. If it's Merlin, evil wins instead.

#### Decrypto
4+ players · Boys vs Girls
1. Each side has 4 secret keywords, numbered 1 to 4. Only your side can see yours.
2. Each turn, one player on the side is the Encryptor. Only they see a secret 3-digit code using three of the numbers 1–4 (e.g. 3-1-4).
3. The Encryptor writes one clue per digit, hinting at the keyword with that number, and reads them out loud.
4. Their teammates work out the code together. Get it wrong and your side takes a Miscommunication.
5. From round 2, the other side tries to crack the same code using every clue you've given so far. If they do, they win an Interception.
6. Two Interceptions wins. Two Miscommunications loses. After 8 rounds, the most Interceptions wins.
Example to carry through every step: keywords 1 Apple, 2 Shark, 3 Moon, 4 Piano; code 3-1-4; clues "Night", "Pie", "Keys".

#### Fishbowl
Done. See the worked example above.
Confirmed rule changes (Jack): the finished script above needs two additions. Work out with Jack where they go.
1. An optional 4th round, Under a blanket, that the Rounds setting can turn on. It could join the three rounds on step 7.
2. Skipping can cost a point. The Skip penalty is a lobby setting that's off unless the group turns it on, and the caption must say so (e.g. on step 6: "Depending on your settings, a skip can cost your team a point").

---

## Not included

AlphaJam is hidden from the game hub. Skip it unless Jack wants it.
