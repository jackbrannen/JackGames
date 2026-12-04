# Spiritual Gifts: UI text

Every line of copy in the app, by screen. Edit anything here and send it back.

## 1. Join
1.1 Status bar: SPIRITUAL GIFTS
1.2 Heading: "Spiritual gifts" / "Enter the room code to join."
1.3 Input placeholder: "Room code" · Button: "Join"
1.4 Wrong code: "No room with that code. Check it and try again."
1.5 Name screen: "Who are you?" / "Tap your name to join." · link: "Use a different room code"
1.5.1 A name someone else is joined as right now is greyed out and can't be tapped, marked "already joined". If two people tap the same name at once, the second sees "Couldn't join" / "Someone else is already joined as [name]. Pick your own name." · "Pick your name"
1.6 Name menu (tap your name, top right): "You're joined as [name]" / "Not [name]? Pick a different name." · "Cancel" / "Change name"
1.6.1 Jack only, in the same menu: "Host only: wipe every turn and result and start the survey over." · "Start over" → "Start over for everyone?" / "Every turn, vote and result so far is erased for good, and everyone goes back to waiting for you to pick. Anyone with the game open stays joined." · "Keep everything" / "Erase and start over"
1.7 While connecting: "Connecting…" / "Joining the room." · Connection drop banner: "Reconnecting…"

## 2. Host picker (Jack only)
2.1 Status: YOUR PICK
2.2 "Who's up next?" / "Tap the person everyone will vote on next."
2.3 Row markers: "not joined", "✓ Had a turn"
2.4 Footnote: "[n] of 17 have joined. Picking someone who has had a turn runs their turn again and replaces their results."
2.5 Confirm: "Start [name]'s turn?" / "Everyone else will mark the gifts they see in [name]." (redo: "[name] has already had a turn. Their new results will replace the old ones.") · "Cancel" / "Start [name]'s turn"
2.6 Footer: "We're done" → "Finish for everyone?" / "This ends the survey and takes everyone to the full results. You can't pick anyone else after this." · "Cancel" / "We're done"

## 3. Holding (everyone else)
3.1 Status: WAITING
3.2 "Waiting for Jack to pick the next person" / "Jack will pick who's next. Hang tight."

## 4. Voting
4.1 Status: VOTING FOR [NAME]
4.2 "What gifts do you see in [name]?" / "Tap every gift you see in them. Tap again to undo. Your choices are anonymous."
4.3 Footer: "Done" / "Done ([n] selected)"
4.4 Confirm: "These are your selections for [name]:" + list, or "You didn't choose anything for [name]." · "Once you lock it in, you can't change it." · "Keep editing" / "Yes, lock it in" (or "Yes, I'm done" when empty)
4.5 After confirming: "Thanks, your picks are in" / "[name]'s results show up as soon as everyone has finished."
4.6 Active person: status YOUR TURN · "Sit tight, [name]" / "Everyone else is marking the gifts they see in you. Your results show up here when they're all finished."
4.7 Who's-finished list: "Who's finished ([x] of [y])" · "Finished" / "Still voting" · "you" tag · empty: "No one else has joined yet."

## 5. Host round controls (Jack only, under the who's-finished list)
5.1 "Host controls" / "Only you see these." · "Show results now" / "Pick someone else"
5.2 "Show results now?" / "Still voting: [names]. Their votes won't count for [name]." · "Cancel" / "Show results"
5.3 "Cancel [name]'s turn?" / "Votes so far are thrown away and you'll go back to picking." · "Keep going" / "Cancel this turn"

## 6. Results
6.1 Status: [NAME]'S RESULTS (own: YOUR RESULTS)
6.2 "The gifts we see in [name]" (own: "The gifts others see in you") / "Ranked by how many people marked each one. From [n] people."
6.3 Row: rank · gift name · definition · "[n] votes" (smaller, own line)
6.4 Nothing marked: "No gifts were marked this time."
6.5 Footer, Jack: "Pick the next person" (after everyone on the list has gone: "See everyone's results") · others: "Waiting for Jack to move on"

## 7. End screen
7.1 Status: ALL RESULTS
7.2 "That's everyone" / "Tap a name to see their results again." · empty: "No one had a turn."
7.3 Person's results: same as 6.2–6.4 · footer "← All names"
