# Common Bugs Reference

Recurring bugs, their symptoms, diagnostic steps, and fixes. Check this when debugging before assuming the code is wrong.

---

## Dynamic Imports Breaking During HMR

**Symptom:** Supabase queries hang infinitely, loadState never completes, infinite loop of "loadState called" logs. Page stuck on "Loading..."

**Diagnostic steps:**
1. Check console for `[HMR] unexpected require(...lib/supabase.js) from disposed module`
2. Check if there are dynamic imports: `await import("../lib/supabase")`
3. Check if supabase is already imported at top of file

**Cause:**
- Dynamic imports (`await import("../../../lib/supabase")`) fail during Hot Module Reload
- Causes Supabase queries to hang without throwing catchable errors
- Results in infinite loadState loop

**Fix:**
1. Remove all dynamic imports: `const { supabase } = await import("../../../lib/supabase")`
2. Use the static import at top of file: `import { supabase } from "../../../lib/supabase"`
3. **Restart dev server** - HMR state is corrupted, hot reload won't fix it
4. Use global replace: `replace_all=true` to remove all occurrences at once

**Prevention:**
- Never use dynamic imports for supabase - it's already imported at top
- If you see HMR warnings in console, restart dev server immediately

---

## Stuck on Loading Screen

**Symptom:** Page shows "Loading..." indefinitely, never renders content.

**Diagnostic steps:**
1. Check browser console for errors
2. Check if `loadState()` is called on component mount
3. Check if state variables are being set (`gameExists`, `game`, `myPlayerId`, `players`)
4. Check localStorage key consistency between pages

**Common causes:**

### localStorage key mismatch
- **Example:** Lobby saves `firsttoworst:CODE:playerId`, play reads `ftw:CODE:playerId`
- **Fix:** Ensure all pages in a game use the same prefix (check home, lobby, play)
- **How to find:** Search for `localStorage.getItem` and `localStorage.setItem` across all pages

### loadState() not called on mount
- **Example:** Missing `useEffect(() => { loadState() }, [code])` 
- **Fix:** Add initial loadState call in mount effect

### gameExists stays null
- **Example:** Table name mismatch (lobby queries `firsttoworst_games`, table is `ftw_games`)
- **Fix:** Check actual table name in Supabase, update queries
- **How to find:** Add `console.log` to loadState to see what data comes back

### Conditional rendering before state loads
- **Example:** `if (!game) return null` but game is null on initial render
- **Fix:** Return "Loading..." text instead of null, or pass `loading` prop to Lobby component

---

## Button Stuck on "Loading..."

**Symptom:** Button shows "Loading..." and never resets, even after action completes.

**Shared guards (FooterButton, 2026-10-20, every game):** the shared `FooterButton` now frees itself in three cases, so a bad handler can no longer trap a player for good:
1. The handler showed `alert()` or got a declined `confirm()`: treated as a failure, resets at once (covers the common `alert(error.message); return` pattern).
2. Still mounted 6 s after a tap that resolved: resets and logs `[FooterButton] "<label>" still loading after 6s` to the console. **That warning means a handler returned without moving the game on: find out why** (Typecast's Ready was a queued board write losing a race with the Ready call, so the server silently ignored it).
3. Its label changed while loading.
Handlers should still throw on error so the reset is immediate and the cause is visible.

**Diagnostic steps:**
1. Check if loading state is reset on BOTH success and error paths
2. Check if this is a phase-changing button (should NOT reset on success)
3. Check browser console for uncaught errors

**Common causes:**

### Loading state only reset on error path
- **Example:** `setLoading(false)` only in catch block, not after successful RPC
- **Fix:** For non-phase-changing buttons, reset on both paths
- **Pattern:**
  ```js
  try {
    await rpc(...)
    setLoading(false)  // ← add this
  } catch (e) {
    setLoading(false)
  }
  ```

### Phase-changing button resets on success (causes flash)
- **Example:** Submit button calls `setLoading(false)` after RPC
- **Fix:** Do NOT reset loading state on success for phase-changing buttons
- **Rule:** Component unmounts when phase changes; leave loading=true
- **See:** CLAUDE.md "Button Loading State" section

### Uncaught error in async handler
- **Example:** RPC throws error, no try-catch, FooterButton never resets
- **Fix:** Wrap RPC calls in try-catch, re-throw after resetting state

### Component doesn't transition after submission (state not refreshed)
- **Symptom:** Button stuck on "Loading..." even though RPC succeeded. Screen doesn't change to show "waiting for others" or next phase.
- **Example:** `submitAnswer()` succeeds but component still renders the submit form because `myAnswerRow` is undefined
- **Root cause:** State isn't refreshed after RPC, so the component doesn't know the submission succeeded
- **Diagnostic:** Check if the async handler calls `loadState()` after the RPC
- **Fix:** Add `await loadState()` after successful RPC (but before any error handling)
- **Pattern:**
  ```js
  async function submitAnswer() {
    const { error } = await supabase.rpc("submit_answer", { ... })
    if (error) { setError(error.message); throw error }
    
    // Load fresh state so component can detect submission and transition
    await loadState()
    
    // Optional: check for matches or do other post-submit logic
  }
  ```
- **Why it works:** After `loadState()` runs, the component re-renders and detects the new data (e.g., `myAnswerRow` is now defined), causing it to render the "waiting" screen instead of the submit form. Since the component changed, FooterButton naturally stays in loading state (which is correct - see "Phase-changing button" pattern above).
- **Note:** This is NOT a phase change, but it IS a screen transition (submit form → waiting screen). The pattern is the same: don't manually reset loading; let the component unmount naturally.

### Missing useEffect to reset loading states on phase change
- **Symptom:** Button stuck on "Loading..." after phase changes (e.g., after clicking "I Won", phase changes from 'playing' to 'countdown' but button never resets)
- **Root cause:** External loading state (e.g., `iWinLoading`) is not reset when phase changes
- **Diagnostic:** Check if there's a useEffect that resets ALL loading states when `gameState?.phase` changes
- **Fix:** Add useEffect to reset all button loading states when phase changes:
  ```js
  useEffect(() => {
    setReadyLoading(false)
    setNewLettersLoading(false)
    setIWinLoading(false)
    // ... reset ALL loading states used in this component
  }, [gameState?.phase])
  ```
- **Why needed:** When using external loading props on FooterButton, the button doesn't auto-reset on phase change. You must manually reset all loading states.
- **Common mistake:** Adding new loading state variable but forgetting to add it to the reset useEffect

### RPC only works in specific phase, but button allows clicks in wrong phase
- **Symptom:** Button stuck on "Loading..." when clicked during wrong phase (e.g., clicking "I Won" during 'countdown' when RPC requires 'playing')
- **Example:** User sees letters during countdown (time-based rendering) and clicks "I Won", but `aj_mark_winner` RPC only works when `phase = 'playing'`, so it silently exits, loadState() returns same phase, useEffect never fires, button stuck
- **Root cause:** UI allows action before database phase has transitioned
- **Diagnostic:** Add console.log to RPC handler to check phase before and after RPC
- **Fix:** Update RPC to accept all relevant phases:
  ```sql
  -- BEFORE: only works in 'playing'
  UPDATE games SET phase = 'processing' WHERE code = p_code AND phase = 'playing';
  
  -- AFTER: works in 'countdown' or 'playing'
  UPDATE games SET phase = 'processing' WHERE code = p_code AND phase IN ('countdown', 'playing');
  ```
- **Alternative fix:** Disable button until phase matches: `disabled={phase !== 'playing'}`
- **Why it happens:** Time-based rendering (show letters when `Date.now() >= revealTime`) can reveal UI before phase updates

### FooterButton not accepting external loading prop
- **Symptom:** Parent component resets loading state via useEffect, but button stays stuck on "Loading..."
- **Root cause:** FooterButton only uses internal loading state, ignores external `loading` prop from parent
- **Diagnostic:** Check if FooterButton component accepts `loading` prop in its parameters
- **Fix:** Update FooterButton to accept optional external loading:
  ```js
  export default function FooterButton({
    onClick,
    loading: externalLoading,  // ← add this
    ...
  }) {
    const [internalLoading, setInternalLoading] = useState(false)
    const loading = externalLoading !== undefined ? externalLoading : internalLoading
    
    async function handleClick() {
      if (loading || disabled) return
      if (externalLoading === undefined) {
        setInternalLoading(true)
        try {
          await onClick?.()
        } catch {
          setInternalLoading(false)
        }
      } else {
        await onClick?.()
      }
    }
  }
  ```
- **When to use:** When parent component needs to control loading state (e.g., reset via useEffect on phase change)

---

## React Hooks Violation

**Symptom:** "Rendered more hooks than during the previous render"

**Diagnostic steps:**
1. Error shows line number — check that line for `useEffect`, `useState`, `useMemo`, etc.
2. Look ABOVE that line for conditional blocks (`if`, early `return`)
3. Check if hook is inside conditional rendering or after early return

**Common causes:**

### useEffect inside conditional block
- **Example:** `if (game.phase === "guessing") { useEffect(() => {...}) }`
- **Fix:** Move useEffect BEFORE the conditional, add phase check inside effect
- **Pattern:**
  ```js
  // WRONG
  if (phase === "X") {
    useEffect(() => {...}, [])
  }
  
  // CORRECT
  useEffect(() => {
    if (phase !== "X") return
    ...
  }, [phase])
  ```

### useEffect after early return
- **Example:** `if (!game) return <div>Loading</div>` then `useEffect(...)` below
- **Fix:** Move ALL hooks above ALL conditional returns
- **Rule:** Hooks must be at the top level, in the same order every render

### Derived state used before declaration
- **Example:** `useEffect(() => { ... isSubject ... })` but `const isSubject = ...` is declared inside conditional block
- **Fix:** Either move declaration above useEffect, or compute inline within effect

---

## Missing Import

**Symptom:** "ReferenceError: supabase is not defined" or similar

**Diagnostic steps:**
1. Check error line number
2. Check top of file for import statement
3. Search for where it should be imported from

**Common causes:**

### Import removed or never added
- **Example:** Component uses `supabase` but has no `import { supabase } from ...`
- **Fix:** Add import at top of file: `import { supabase } from "../../../lib/supabase"`

### Wrong import path
- **Example:** `import { supabase } from "../../lib/supabase"` but file is 3 levels deep
- **Fix:** Count directories to lib/, use correct number of `../`

---

## Vercel Build Fails — Module Not Found

**Symptom:** Local build works, Vercel build fails with "Module not found: Can't resolve '../lib/useSubmitNudge'"

**Diagnostic steps:**
1. Check if file exists on disk
2. Check if file is committed to git: `git ls-files lib/useSubmitNudge.js`
3. Check if recent changes added new imports

**Common causes:**

### File exists but not committed
- **Example:** Copied `lib/useSubmitNudge.js` to game but didn't `git add`
- **Fix:** `git add lib/useSubmitNudge.js && git commit`
- **Prevention:** After copying shared lib files, always commit them

### Wrong file path in import
- **Example:** `import useSubmitNudge from "../lib/useSubmitNudge"` but file is at `./lib/`
- **Fix:** Verify relative path is correct

---

## Component Not Working as Expected

**Symptom:** Shared component doesn't look right or behave correctly

**Diagnostic steps:**
1. Read the component spec comment at top of component file
2. Check if all required props are passed
3. Check if prop values match spec (e.g. colors object has correct keys)
4. Compare against StyleGuide visual reference

**Common causes:**

### Missing required props
- **Example:** Lobby component missing `colors` prop, uses fallback defaults
- **Fix:** Check component spec, pass all required props

### Wrong prop structure
- **Example:** Passing `color` instead of `colors={{ dark, mid, wl, yellow }}`
- **Fix:** Read component spec for exact prop shape

### Not following component spec
- **Example:** Settings rendered inline instead of via modal
- **Fix:** Check component spec for settingsContent usage (takes closeModal callback)

---

## Dummy Game Not Following Spec

**Symptom:** Dummy game behaves incorrectly (auto-advances, creates "Player N" names, etc.)

**Diagnostic steps:**
1. Check tasks.md for dummy game spec
2. Check if implementation matches: auto-join (only if profile), pre-fill text

**Common causes:**

### Didn't read spec before implementing
- **Example:** Implemented dummy auto-join as "always create Player N"
- **Fix:** Read tasks.md "Dummy Game spec" section:
  1. Auto-join — use saved profile username (only if exists)
  2. Pre-fill text fields — fill with random ideas when phase starts
- **Prevention:** Follow CLAUDE.md Rule #1 — always read spec first

### Auto-advancing through phases
- **Example:** Auto-submit drawings after 1 second in dummy game
- **Fix:** Remove auto-advance logic; dummy games should still require user interaction
- **Rule:** Dummy = auto-join + pre-fill, NOT auto-play

---

## Footer Covering Content

**Symptom:** Sticky footer overlaps bottom content (buttons, controls, etc.)

**Diagnostic steps:**
1. Check if container has `paddingBottom: BOTTOM_PAD` or accounts for footer height
2. Check if using fixed height container (100dvh)

**Common causes:**

### Missing paddingBottom
- **Example:** Scrollable content has no bottom padding
- **Fix:** Add `paddingBottom: BOTTOM_PAD` where `BOTTOM_PAD = calc(${FOOTER_H + 8}px + env(safe-area-inset-bottom))`

### Fixed height doesn't account for footer
- **Example:** Drawing canvas container is `height: "100dvh"` with footer inside
- **Fix:** `height: calc(100dvh - ${FOOTER_H}px - env(safe-area-inset-bottom))`
- **Rule:** If container is 100dvh AND footer is sticky inside it, subtract footer height

---

## Profile Not Persisting / Auto-Join Failing

**Symptom:** User enters profile but it doesn't save, or auto-join doesn't work

**Diagnostic steps:**
1. Check localStorage and cookie in browser dev tools
2. Check if saveProfile called with complete profile (has `username`)
3. Check auto-join logic gates on `savedProfile?.username`

**Common causes:**

### Calling saveProfile without username
- **Example:** `saveProfile({ firstName, lastName })` without username
- **Fix:** Never call saveProfile unless `username` is present
- **Rule:** See CLAUDE.md "Profile Management Rules"

### Auto-join using fallback value
- **Example:** Auto-join with `firstName` when `username` is missing
- **Fix:** Gate auto-join on `savedProfile?.username`, not state variables

### Cookie/localStorage out of sync
- **Example:** localStorage has old data, cookie is authoritative
- **Fix:** Always merge with cookie as override (see CODE_PATTERNS.md for loadProfile implementation)

---

## FooterButton Stuck on "Loading..."

**Symptom:** Submit button shows "Loading..." and won't reset even after submission completes or fails. Button is grayed out and unclickable.

**Diagnostic steps:**
1. Check if page is passing `loading={someState}` prop to FooterButton
2. Check if FooterButton component accepts the `loading` prop in its parameters
3. Check if parent component has useEffect that resets loading state when phase/index changes

**Cause:**
- FooterButton component was using only internal loading state, ignoring external `loading` prop
- When parent component reset its state (e.g., `submittingAnswer` via useEffect), FooterButton's internal state stayed true
- Component didn't unmount so internal loading state never reset

**Fix:**
1. Update FooterButton to accept optional `loading` prop
2. Use external loading if provided, otherwise fall back to internal state:
   ```javascript
   const [internalLoading, setInternalLoading] = useState(false)
   const loading = externalLoading !== undefined ? externalLoading : internalLoading
   ```
3. Only manage internal loading if no external loading provided

**Example in Drawful:**
- `Drawful/components/FooterButton.js` updated to accept `loading` prop
- Now properly respects `loading={submittingAnswer}` from play page
- When useEffect resets `submittingAnswer` on phase change, button shows "Submit" again

**Prevention:**
- When using FooterButton with external state, always pass `loading` prop
- Ensure parent has cleanup logic (useEffect) to reset loading states

---

## Game Stuck on "Waiting for answers"

**Symptom:** Drawful stuck on "Waiting for answers" screen even when all players submitted. Shows "X / X done" but never advances to voting.

**Diagnostic steps:**
1. Check database: count answers where `is_real = false` for current drawing
2. Count non-artist players
3. Check if counts match
4. Check game phase - should be 'guessing', should advance to 'voting'

**Cause:**
- `drawful_submit_answer` RPC function was missing logic to auto-advance phase
- It inserted the answer but didn't check if all answers were in
- No trigger to move from 'guessing' → 'voting' phase

**Fix:**
Update `drawful_submit_answer` to count answers and auto-advance:
```sql
-- Count how many non-artist players exist
SELECT count(*) INTO v_total_non_artist
FROM drawful_players WHERE game_code = p_code AND id != p_drawing_player_id;

-- Count how many fake answers have been submitted
SELECT count(*) INTO v_submitted
FROM drawful_answers
WHERE game_code = p_code
  AND drawing_player_id = p_drawing_player_id
  AND is_real = false;

-- If all non-artist players have submitted, advance to voting
IF v_submitted >= v_total_non_artist THEN
  UPDATE drawful_games SET phase = 'voting' WHERE code = p_code;
END IF;
```

**Related Issue:** Missing `drawful_start_game` function
- Game also needs real answers (prompts) inserted at start
- Create function that inserts `is_real = true` answer for each player's prompt

**Example:** `Drawful/supabase/pending_migrations.sql` has both functions

---

## Null Constraint Error on Submit

**Symptom:** Error message "null value in column 'text' violates not-null constraint" when submitting answers/input.

**Diagnostic steps:**
1. Check if frontend validates input before submission
2. Check if RPC function validates parameters
3. Check if text could become empty after processing (trim, capitalization, etc.)

**Cause:**
- Frontend validation may check raw input but send processed version
- RPC function receives null or processes text to empty string
- Database constraint violated on INSERT

**Fix:**
Add validation in RPC function before INSERT:
```sql
-- Validate text is not null or empty
IF p_text IS NULL OR trim(p_text) = '' THEN
  RAISE EXCEPTION 'Answer text cannot be empty';
END IF;

-- Trim before inserting to ensure clean data
INSERT INTO table (text) VALUES (trim(p_text));
```

**Prevention:**
- Always validate input in both frontend AND backend
- Use `trim()` before checking emptiness
- Add frontend double-check after processing but before RPC call

**Example in Drawful:**
```javascript
const trimmed = answerText.trim()
if (!trimmed) {
  setSubmitting(false)
  return
}
// Then call RPC with trimmed value
```

---

## Circular Reference Error on Game Creation

**Symptom:** "TypeError: JSON.stringify cannot serialize cyclic structures" or "TypeError: Converting circular structure to JSON --> starting at object with constructor 'HTMLButtonElement' | property '__reactFiber$...' -> object with constructor 'FiberNode'"

**Diagnostic steps:**
1. Check if error appears when clicking Create Game button
2. Check if code throws Supabase error objects
3. Check for console.error() calls in event handlers
4. Look for pattern: error related to HTMLButtonElement and React Fiber

**Cause:**
When Supabase errors are thrown from within React event handlers (like onClick), Next.js dev overlay tries to serialize the entire execution context including React Fiber references from the button element. These create circular references that can't be stringified.

**Fix:**
Option 1 - Return error strings instead of throwing:
```javascript
// WRONG - throws error object with circular refs
async function createGame() {
  const { error } = await supabase.from("games").insert(...)
  if (error) throw error  // ← circular reference
}

// CORRECT - return null on error
async function createGame() {
  const { error } = await supabase.from("games").insert(...)
  if (error) return null
  return code
}
```

Option 2 - Don't call console.error in event handlers:
```javascript
// WRONG - Next.js serializes context when logging
async function onClick() {
  try {
    await createGame()
  } catch (e) {
    console.error('[Game] Error:', e)  // ← triggers serialization
  }
}

// CORRECT - just set error state
async function onClick() {
  const code = await createGame()
  if (!code) {
    setError("Failed to create game")
  }
}
```

**Additional Fix - Use Dynamic Import:**
If database inserts are failing silently, try dynamic import of Supabase client:
```javascript
// WRONG - static import may not work in all contexts
import { supabase } from "../lib/supabase"

// CORRECT - dynamic import (like GameOfWhat pattern)
async function createGame() {
  const { supabase } = await import("../lib/supabase")
  // ... rest of function
}
```

**Example from Copycats:**
- Static import caused database inserts to fail silently
- Throwing errors caused circular reference serialization
- Solution: dynamic import + return null pattern
- See commit 86c46d5

**Prevention:**
- Never throw raw Supabase error objects from event handlers
- Extract error.message before throwing, or return error strings
- Avoid console.error() in React event handlers in dev mode
- Use dynamic import for Supabase if static import causes issues

---

## Cannot Test Game — Database Tables Don't Exist

**Symptom:** Game creation succeeds (URL changes to /GAMECODE) but lobby shows "Room not found". Cannot test any game functionality.

**Diagnostic steps:**
1. Check if table names in code match table names in migrations
2. Check if migrations have been applied to production database
3. Try to create a game - if it redirects but shows "Room not found", tables likely don't exist
4. Check RLS policies are permissive (allow all for anon)

**Causes:**

### Migrations not applied to production
- **Example:** Telestrations had `tel_games` tables defined in pending_migrations.sql but never applied to Supabase
- **Fix:** Use Supabase MCP plugin to execute the migration SQL directly:
  ```javascript
  mcp__plugin_supabase_supabase__execute_sql({
    project_id: "...",
    query: "CREATE TABLE IF NOT EXISTS tel_games (...); ..."
  })
  ```
- **How to find project_id:** `mcp__plugin_supabase_supabase__list_projects()`

### Table name mismatch between code and migrations
- **Example:** Telestrations lobby queried `telestrations_games` but migrations created `tel_games`
- **Diagnostic:** grep for table names: `grep -n "from.*TABLE_NAME" app/[code]/page.js`
- **Fix:** Update code to match migration table names (use replace_all for consistency)

**How to verify fix:**
1. After applying migrations, try creating a game
2. Should redirect to lobby with player list visible (not "Room not found")
3. Should be able to join, see players update in real-time

**Prevention:**
- Apply migrations to production immediately after creating them
- Use consistent table naming convention (either full name or abbreviated)
- Test game creation end-to-end after any schema changes

---

## FooterButton Stuck on "Loading..." During Multi-Step Progression

**Symptom:** Button shows "Loading..." indefinitely during reveal/progression phases where the same button advances through multiple steps (step 0→1→2→3). Button resets correctly on first click but gets stuck on subsequent clicks.

**Diagnostic steps:**
1. Check if button key prop is static (e.g., `key="reveal"`) or dynamic
2. Add console.log to measure RPC and database query timing
3. Check if `loadState()` or similar refresh is called after RPC
4. Verify button text/function changes between steps

**Cause:**
FooterButton has internal `loading` state that only resets on error, not success. When the same button instance is reused across multiple progression steps, React doesn't unmount it between steps because the `key` prop stays the same. The internal loading state persists from one step to the next.

**Example:**
```javascript
// WRONG - static key means same FooterButton instance across all steps
<FooterButton key="reveal" onClick={handleAdvanceReveal}>
  Reveal
</FooterButton>

// On step 0→1: button sets loading=true, RPC completes, but key="reveal" stays same
// On step 1→2: React reuses the same instance, loading is still true from step 0
```

**Fix:**
Use dynamic keys that include the current progression state:
```javascript
// CORRECT - key changes with each step, forcing fresh button instance
<FooterButton 
  key={`reveal-${currentRevealStep}`} 
  onClick={handleAdvanceReveal}
>
  Reveal
</FooterButton>

// For chain/round progression:
<FooterButton 
  key={`next-chain-${currentRevealChain}`} 
  onClick={handleNextChain}
>
  {isLastChain ? "Finish →" : "Next chain →"}
</FooterButton>
```

**Why it works:**
- When `currentRevealStep` changes (0→1→2→3), the key changes
- React unmounts the old FooterButton and mounts a fresh one
- Fresh instance has `loading=false` by default
- Natural component lifecycle handles state reset

**Additional optimization:**
Create a lightweight state refresh function that queries only what's needed:
```javascript
// Instead of calling full loadState() (3+ queries)
async function loadGameOnly() {
  const { data } = await supabase
    .from("games").select("*").eq("code", code).single()
  if (data) setGame(data)
}

// Call after RPC to immediately update UI
async function handleAdvance() {
  await supabase.rpc("advance_step", { ... })
  await loadGameOnly()  // Fast 1-query refresh
}
```

**Example from ExquisiteCorpse:**
- Reveal phase has 4 steps per chain, 4 chains total (16 button clicks)
- Static `key="reveal"` caused button to stay stuck after first click
- Changed to `key={`reveal-${currentRevealStep}`}` 
- Also added `loadGameOnly()` to reduce queries from 3→1
- See commits e7015b6, a3c46d6

**Prevention:**
- Use dynamic keys for any multi-step progression buttons
- Include the step/index/chain number in the key
- Don't try to manually reset FooterButton's internal loading state
- Let React's component lifecycle handle state reset naturally

---

## State-Advancing RPC Advances Prematurely (client `disabled` is the only guard)

**Symptom:** A player "accidentally" advances a shared phase (e.g. locks in the group's guess, submits, ends a turn) when it should be impossible — most often right after a phase transition, or with an empty/incomplete board.

**Cause (two compounding bugs):**
1. **The RPC trusts the client.** The phase-advancing RPC just flips the phase (`UPDATE ... SET phase='next' WHERE phase='current'`) with **no server-side validation** that the preconditions are met (board full, all players submitted, etc.). The only thing preventing a premature advance is the button's client-side `disabled` prop.
2. **The client guard flashes enabled across a transition.** The `disabled`/`allPlaced` flag is derived from **local** state (e.g. local `slots`) that carries **stale-full values for one render frame** when the phase changes, before the reset effect (`useEffect` on `boardKey`) clears it. Effects run after paint, so the button is briefly painted enabled. Since the footer button occupies the same screen position across phases, a lingering/double tap from the *previous* action lands on it and fires the RPC.

**Example (Typecast, `tc_submit_guess`):** assign→guess flip left each player's local `slots` full from their just-submitted casting; for one frame "Lock in the group's guess" rendered enabled on an empty shared board; a double-tap advanced the round scoring 0. The RPC had no check that `pending` was filled.

**Fix — always both layers:**
1. **Server (authoritative):** validate preconditions inside the RPC before advancing. Read the state first, `RETURN` (no-op) if not ready:
   ```sql
   SELECT pending, ... INTO v_pending, ... FROM tc_games WHERE code=p_code AND phase='guess';
   IF NOT FOUND THEN RETURN; END IF;
   IF array_length(v_pending,1) IS DISTINCT FROM v_slots
      OR EXISTS (SELECT 1 FROM unnest(v_pending) w WHERE w IS NULL OR w='') THEN
     RETURN;  -- board not full: refuse to advance regardless of client
   END IF;
   UPDATE tc_games SET phase='reveal' WHERE code=p_code AND phase='guess';
   ```
2. **Client:** derive the guard from the **shared/DB truth** (exactly what the RPC will act on), not local optimistic state, so the button can't flash enabled across a transition. E.g. gate the guess button on `pendingFromDb` (the synced board) rather than local `slots`.

**Prevention:**
- Any RPC that advances a shared phase or scores must re-check its preconditions server-side. Client `disabled` is UX, never a security/consistency guarantee.
- When a guard depends on state that resets on phase change, base it on the synced/DB value, or ensure the reset happens before the button can render enabled.
- Audit other games' phase-advancing RPCs (`*_submit_*`, `*_next_*`, `*_advance_*`, `*_end_turn`) for the same missing server-side validation.

---

## Shared Word/Prompt Pool Deals the Same Item to Two Concurrent Games

**Symptom:** The same word/clue/prompt shows up in two different games run close together in time, even though the pool is supposed to hand out each item once and remove it.

**Cause:** `woe_start_game` and `woe_award_points` picked a word with `SELECT word FROM woe_words ORDER BY random() LIMIT 1`, then removed it with a **separate** `DELETE FROM woe_words WHERE word = ...` statement. Postgres transactions don't see each other's uncommitted writes, so if two games' RPC calls land close together (same few seconds), both `SELECT`s can see the same still-present row before either `DELETE` commits — both games get dealt the same word.

Note: this is a real, fixed bug, but it is NOT what caused the "Carpool Karaoke" report below — that repeat happened across games days apart, which this race can't explain. See the swap-word entry for the actual cause of that report.

**Fix:** Make the pick and the removal a single atomic statement, using `FOR UPDATE SKIP LOCKED` so a concurrent transaction skips a row another transaction is mid-delete on instead of also selecting it:
```sql
-- WRONG — two statements, race window between them
SELECT word INTO v_word FROM woe_words ORDER BY random() LIMIT 1;
DELETE FROM woe_words WHERE word = v_word;

-- CORRECT — one atomic statement, no race window
DELETE FROM woe_words
WHERE word = (SELECT word FROM woe_words ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED)
RETURNING word INTO v_word;
```

**Fixed in:** WhatOnEarth (`woe_start_game`, `woe_award_points` both branches, `woe_swap_word`), 2026-07-04.

**Still needs auditing** — same `ORDER BY random()` + separate delete/mark-used pattern found in: ExquisiteCorpse, Drawful (`drawful_prompts`), Telestrations. Not confirmed broken, but same shape of bug is possible wherever a shared pool is drawn down across concurrent games.

---

## Swapped-Away Word Returns to the Pool, Reappears in a Later Game

**Symptom:** A word/clue that already appeared in an earlier game (possibly days ago) shows up again in an unrelated later game — not a near-simultaneous repeat, just a plain "haven't we seen this before" days later.

**Example:** WhatOnEarth — a group saw "Carpool Karaoke" reappear days after an earlier game. Initially misdiagnosed as the concurrent-pick race above (wrong: that only explains near-simultaneous repeats, and these games were days apart).

**Actual cause:** `woe_swap_word` lets a team swap out the current word for a new one (available on attempt 1, while paused). The old code put the swapped-out word right back into the shared pool:
```sql
DELETE FROM woe_words WHERE word = v_new_word;              -- take the replacement out
INSERT INTO woe_words (word) VALUES (v_old_word)             -- put the swapped-out word BACK
  ON CONFLICT (word) DO NOTHING;
```
So a word that had already been *shown* to one table (then swapped away) went back into circulation and could be dealt to any future game — explaining a repeat arbitrarily far apart in time.

**Fix:** Don't reinsert the swapped-out word. Once a word has been shown to a table at all, it's retired for good, regardless of whether it was played, completed, or swapped away.

**Fixed in:** WhatOnEarth `woe_swap_word`, 2026-07-04.

**Prevention:** Any "skip/swap/redraw" feature on a depleting shared pool must not return the skipped item — that defeats the entire point of tracking what's been "used." Audit other games with a similar skip/redraw mechanic for the same pattern.

---

## FooterButton Stuck on "Loading…" Because the RPC Silently No-ops on a JSONB Key Mismatch

**Symptom:** Button stuck on "Loading…" forever after submitting — not intermittent, happens on literally every attempt. No error shown to the user.

**Example (SoClover):** submitting clues after placing cards never advanced. `onSubmitClues` sets `submitting = true`, calls the RPC, and — per the standard "phase-changing button" pattern — deliberately does NOT reset `submitting` on success, trusting the component to unmount when `myBoard.status` flips to `"submitted"`. But it never flipped.

**Cause:** `soclover_submit_clues`'s validation guard checked clue keys `'NW','NE','SE','SW'`:
```sql
FOR v_leaf IN SELECT unnest(ARRAY['NW','NE','SE','SW']) LOOP
  v_clue := trim(p_clues ->> v_leaf);
  IF v_clue IS NULL OR v_clue = '' THEN RETURN; END IF;
END LOOP;
```
but the client (`lib/clover.js` `LEAF_NAMES`) sends clues keyed `topLeft, topRight, bottomRight, bottomLeft`. `p_clues->>'NW'` never matches any key the client actually sends, so it's always `NULL`, the guard trips on the first iteration, and the function hits a silent `RETURN` — the `UPDATE ... SET status = 'submitted'` never runs, and no exception is raised. The client sees `error = null` and thinks it worked; the board just never changes state, so the button waits forever for a phase change that isn't coming.

**Fix:** Match the RPC's validation keys to whatever the client actually sends. Don't assume the two are in sync just because neither side errors — check the exact key strings, e.g. `grep` the client's payload-building code against the RPC's `->>`/`->` accessors.

**Fixed in:** SoClover `soclover_submit_clues`, 2026-07-05.

**Prevention:** Any RPC that reads named JSONB keys sent from the client should have those key names double-checked against the client's actual object shape (not just assumed from variable/column naming elsewhere in the codebase) — a mismatch here doesn't throw, it just silently does nothing, which is worse than a crash because it looks like a hang/loading bug instead of pointing at the real cause.

---

## Player Sees Fewer Items Than They Were Actually Assigned (Silently Truncated List)

**Symptom:** A player's list of assigned items (words, clues, cards) has fewer entries than the database record actually holds — not a crash, not an error, just a visibly short list. Downstream, anyone viewing/guessing against that player's full assignment sees more items than the player ever interacted with.

**Example (First to Worst, 2026-08-17):** 8-player game, everyone submitted exactly 5 words each. Several players' locked-in `ranking` array only had 3–4 entries even though `ftw_players.assigned_word_ids` was correctly 5 for every single player (confirmed via direct DB query — the assignment logic itself was fine). During group guessing, the other players were shown all 5 of that player's assigned words, 1–2 more than the ranker had actually ranked.

**Cause:** The client keeps a local cache of item *content* (`allWords`, keyed by id) separate from the *assignment* (`assigned_word_ids`, an array of ids on the player row). A helper (`resolveWords`) maps assigned ids through that local cache and **silently drops any id it can't find** (`.filter(Boolean)`). The realtime subscription only listened for changes on the `_games` and `_players` tables — never the table holding the item content itself. So a player whose last full refetch happened *before* some other player submitted their words would have a stale, incomplete content cache; when their phase flipped to "rank these," any assigned id pointing at content they hadn't fetched yet just vanished from their list instead of erroring.

**Fix:**
1. Add a realtime subscription for the content table too (not just the row that references it by id), so the local cache never depends on request timing.
2. Make sure that table has `REPLICA IDENTITY FULL` if the subscription filters on a non-PK column (e.g. `game_code`) — otherwise DELETE payloads won't carry the filter column and those events get dropped (see the "Realtime replica identity" memory).
3. As defense in depth, don't seed the resolved list once and never touch it again — keep re-resolving (harmless once it reaches full length) until it actually matches the assignment's length, so a slow/late-arriving realtime event self-heals instead of permanently truncating the player's list.

**Fixed in:** FirstToWorst `app/[code]/play/page.js` (added `ftw_words` subscription + replica identity + self-healing resolve), 2026-08-17.

**Prevention:** Whenever a player's UI is built by resolving a list of ids through a locally-cached lookup table, audit that the lookup table's *source* table is itself subscribed to realtime — subscribing only to the row that references the ids (not the table holding what they point to) is an easy gap to miss, and it fails silently (a dropped item, not a visible error) which makes it look like a totally unrelated bug downstream.

---

## Gossip syncKey Includes a High-Frequency Field, Turning a Live-Cursor Interaction into a Reload Storm

**Symptom:** During heavy use of a live-cursor/drag-style interaction (dragging items to reorder, live board editing), the game becomes extremely slow or unresponsive for everyone in the room — not just the player dragging. Supabase egress/request-volume charts show a sustained spike (thousands of requests/minute) for as long as the interaction continues.

**Example (FirstToWorst, 2026-08-23):** A 10-player game dragging words into rank order produced ~15,400 requests in 27 minutes (~9.5/sec sustained) — roughly 30x what 10 clients on a 60s poll should ever generate.

**Cause:** The drag handler correctly avoided nudging on every drag tick (per the standard rule — see REALTIME.md), writing the live-cursor position straight to a `last_move`-style DB column so it propagates via the already-payload-patched `postgres_changes` handler. But the separate **gossip** mechanism — "re-broadcast a `sync` event when this client's own state changed, so a peer that missed the realtime push catches up" — computed its dedup key *including* that same `last_move` column:
```js
const syncKey = `${game.phase}:${game.round_phase}:${game.current_round}:${game.last_move}`
if (syncKeyRef.current !== syncKey) channel.send({ type: "broadcast", event: "sync" })
```
Since `last_move` is a nonce that changes on *every single drag step*, every drag looked like a "new state" to the gossip logic. Every client that received a drag update re-broadcast a `sync` event to every other client, and the broadcast handler (`.on("broadcast", { event: "sync" }, loadState)`) forced each of those peers through a full multi-table `loadState()` reload — which itself recomputed the same `last_move`-including key, making the loop self-reinforcing. One drag step could fan out into dozens of full reloads across a full room.

**Fix:** Remove the high-frequency field from the gossip syncKey — scope it to genuine phase/round/turn-level transitions only. The live-cursor field still propagates fine via the payload-patched realtime handler; it never needed gossip.

**Fixed in:** FirstToWorst `app/[code]/play/page.js` (`loadState()` and `applyGameRow()`, both syncKey computations), 2026-08-23.

**Prevention:** Any column written on every tap/drag/keystroke (a live-cursor position, a typing nonce, a `last_move`-style field) must be excluded from a gossip/dedup syncKey, not just excluded from a direct nudge call — the same "fires on every interaction" rule applies to *any* mechanism that can trigger a broadcast or reload, not only the obvious one. Audit every `syncKey`/`key` template string built from a game row for fields that update at interaction-frequency rather than state-transition-frequency.

---

## Reconnect Backoff Resets on Every Bare Success, Letting a Flapping Connection Bypass It Entirely

**Symptom:** A large multiplayer game suddenly goes unresponsive for the *whole room* for ~30 seconds — every player's screen goes blank/stale, refreshing does nothing, then everything catches up and repaints at once. Supabase request-volume logs show one specific device generating dramatically more traffic than everyone else in the room (e.g. 60% of all requests from one of six devices).

**Example (Copycats, 2026-08-24):** One player's phone with unstable venue WiFi/cellular generated ~10,500 of ~17,700 requests to a single game in 36 minutes — the other 5 devices in the room did 1,400–2,900 each, elevated but nowhere close.

**Cause:** The realtime reconnect logic uses exponential backoff on failure (`CHANNEL_ERROR`/`TIMED_OUT`/`CLOSED`) — but resets the attempt counter to 0 on *any* bare `SUBSCRIBED` status:
```js
if (status === "SUBSCRIBED") {
  reconnectAttempt = 0   // ← resets immediately, no matter how briefly connected
  loadState()
}
```
A connection that's *flapping* — briefly connects, drops again within a second or two, repeat — hits `SUBSCRIBED` just long enough to zero the backoff counter before its next drop, so the exponential delay never accumulates. The client can reconnect (and call `loadState()`, a multi-table refetch) as fast as the network allows, effectively unthrottled, despite backoff code being present and "working" by every unit-level check. The resulting flood saturates the shared Postgres connection pool, degrading REST and Realtime for every other client in the game — not just the flapping one.

**Fix:** Only reset the attempt counter after the connection has stayed `SUBSCRIBED` for a minimum stable duration (e.g. 10s), not on every bare success:
```js
if (status === "SUBSCRIBED") {
  clearTimeout(stableTimer)
  stableTimer = setTimeout(() => { reconnectAttempt = 0 }, 10000)
  loadState()
}
// on CHANNEL_ERROR/TIMED_OUT/CLOSED: clearTimeout(stableTimer) too, so a
// drop before the stable window elapses doesn't sneak a reset in.
```

**Fixed in:** Copycats `app/[code]/play/page.js`, 2026-08-24.

**Prevention:** Any exponential-backoff/reconnect loop that resets its counter on success must consider the *flapping* failure mode (rapid connect/drop/connect), not just the *sustained outage* failure mode it's usually designed for — a naive reset-on-success is only real backoff against the latter. Audit other games' `CHANNEL_ERROR`/`TIMED_OUT`/`CLOSED` reconnect handlers for the same bare `reconnectAttempt = 0` pattern.

---

## Full-Codebase Realtime Audit, 2026-08-24 — Findings

Following the two bugs above, ran a systematic sweep of all 20 active games for the same general failure classes. Most games were clean; real hits below.

**Unfiltered `postgres_changes` subscription** (no `filter:`, so every row change across every concurrent game of that type in the whole database triggers a reload here):
- Fishbowl lobby (`app/[code]/page.js`) — `players` table subscription had no filter. (The play-page version was already correctly filtered.)
- ReverseCharades lobby AND play page — `reversecharades_players` subscription had no filter in both files.
- Fixed by adding `filter: "game_code=eq.${code}"` to each.

**`nudge()`/broadcast fired on a repeated-tap interaction** (same shape as the FirstToWorst/Copycats bugs above, just via a direct `nudge()` call instead of a gossip syncKey):
- SamePage's `incrementMatch`/`decrementMatch` — back the +/- match-count stepper on the reveal screen, which a player naturally taps repeatedly while comparing answers. Each tap broadcast a `sync` event, forcing every other client through a full 3-table `loadState()`. Fixed by removing the `nudge()` calls — the write already propagates via the payload-patched `postgres_changes` handler.

**Missing `REPLICA IDENTITY FULL` on a table filtered by a non-PK column** (DELETE payloads only carry the PK under default identity, so the client-side filter can't match and the row silently never disappears — see the "Realtime replica identity" memory for the general pattern):
- `gow_answers`, `gow_votes` (GameOfWhat) — filtered client-side on `question_id`, a non-PK column.
- `wb_players` (WordBirds) — filtered on `game_code`, a non-PK column.
- Fixed with `ALTER TABLE ... REPLICA IDENTITY FULL` on all three.

**RPC guards that silently no-op instead of raising** (same class as the Avalon/Typecast fixes earlier tonight — a guard failure leaves `error` null, so a `FooterButton` following the "never reset loading on success, only unmount" pattern hangs on "Loading…" forever):
- `dc_submit_clues`/`dc_submit_guess` (Decrypto) — the *early* guards (phase/round_phase, wrong player, empty clues) gate the `INSERT` the client's UI depends on to unmount; fixed to raise. The *later* guards in `dc_submit_guess` (waiting on the other team's guess, the atomic resolve-claim) are legitimate normal-flow waits/race guards — deliberately left as silent returns, since the client's button already unmounts once the caller's own guess row exists, independent of whether those later branches run.
- `start_codenames_game` — silent no-op on a guard failure, but the client navigates to `/play` unconditionally on success (`error === null`), landing players in a phase-mismatched game with no error shown. Fixed to raise.
- `wb_start_game` (WordBirds) — fixed to raise on both the player-count and starting-points/phase guards.

**Checked and confirmed clean:** unfiltered-subscription and nudge-on-tap checks across Avalon, Codenames, Decrypto, Drawful, ExquisiteCorpse, GameOfWhat, HearingVoices, MrWhite, SecretPhrase, SoClover, SoundBoard, Telestrations, ThingsInRings, WhatOnEarth, WordBirds, Copycats, Typecast. WhatOnEarth's two previously-documented shared-pool race fixes (`woe_start_game`/`woe_award_points`/`woe_swap_word`) reconfirmed intact. No new shared-pool races found (WordBirds/ThingsInRings pools are scoped per-game, not shared across concurrent games).

**Noted but not fixed (low severity, no player-facing hang in normal play):** Fishbowl's `start_turn` guard, ReverseCharades's `rc_start_turn` (caller already resets loading unconditionally), ThingsInRings's `tir_start_game` (auto-start effect, not bound to visible loading UI), a duplicate/dead `cc_start_game(p_code)` overload in Copycats (client only ever calls the `p_host_id` version).

---

## `.next` Corrupted by Dropbox Sync, Causing "Cannot find module './NNN.js'" and an Infinite Crash/Reload Loop

**Symptom:** Dev server intermittently throws `Error: Cannot find module './276.js'` (or any other numbered chunk) with a stack trace through `webpack-runtime.js`, either as a one-off 500 or — worse — as a *repeating* `[Fast Refresh] performing full reload because your application had an unrecoverable error` loop that never settles. While a page is stuck in that loop, **client-side state never survives long enough to do anything useful**: `useEffect`s that depend on timers, polling, or realtime state look like they "just don't fire," even though the code driving them is completely correct. Symptoms downstream of this are wildly inconsistent from one test to the next — same code, same repro steps, sometimes works, sometimes doesn't — because whether a given tab is mid-crash-loop at the moment you're testing is essentially random.

**Example (Copycats, 2026-08-26/27):** Spent an entire session chasing a "the auto-submit-on-timeout timer doesn't fire" bug that turned out to be two *different* real bugs plus this one making both nearly impossible to diagnose. Every manual test of the actual RPC logic (direct SQL calls, a monkey-patched spy on the Supabase client, raw `fetch()` from inside the stuck tab) proved the server-side logic and network path were fine — yet the live page kept failing randomly. The tell was buried in the browser console the whole time: `[Fast Refresh] performing full reload because your application had an unrecoverable error`, repeating every few seconds. Pulling the actual page error revealed `Cannot find module './818.js'`, and inspecting `.next/server/` showed files like `app-paths-manifest (Jack Brannen's conflicted copy 2026-08-26).json` sitting right next to the real ones.

**Cause:** This entire monorepo lives inside a Dropbox-synced folder (`~/Library/CloudStorage/Dropbox-Personal/...`). `next dev`/`next build` write to `.next` continuously and rapidly — dozens of file writes per second during active compilation. Dropbox's sync daemon watches the same directory and tries to sync every one of those writes to the cloud and back. The two processes race:
1. Dropbox syncs a half-written or since-superseded chunk file back onto disk *after* Next.js has already moved past it, silently reintroducing stale/inconsistent state into a directory Next.js assumes it fully controls.
2. When Dropbox detects two processes have "simultaneously" modified the same file (which is exactly what a rapid dev-server write plus Dropbox's own sync-back looks like), it resolves the conflict by renaming the loser to `<filename> (Full Name's conflicted copy YYYY-MM-DD).ext` — spraying junk files into `.next` that Next.js never expected and doesn't clean up.
3. Neither corruption mode reliably throws at compile time — it manifests later, at *request* time, as `Cannot find module './NNN.js'` when the webpack runtime tries to load a chunk that Dropbox has since mangled or replaced.
4. Because a full page crash triggers Next.js's Fast Refresh "unrecoverable error → full reload" path, and the *reload itself* re-triggers the same race (more `.next` writes, more Dropbox interference), a genuinely corrupted `.next` can crash-loop indefinitely rather than failing once and stopping.
5. `rm -rf .next` looks like a fix in the moment, but doesn't fix the *cause* — Dropbox keeps syncing into whatever gets written next, so corruption reappears unpredictably, often within the same debugging session, which is what made this look like a flaky/intermittent code bug rather than an environment problem.

This also fully explains the repeated, otherwise-inexplicable Firefox crashes during this session: a page stuck in a tight crash/full-reload loop, multiplied across several open tabs, is a plausible trigger on its own — independent of anything about the dev-server-restart theory that was tried first.

**Fix attempt #1 (did not actually work — `xattr`):** `xattr -w com.dropbox.ignored 1 .next`. Insufficient — Dropbox still created conflicted-copy files inside the directory despite the ignore flag, confirmed by their literal presence in `.next/server/` afterward. Also fragile even if it had worked: the xattr lives on the directory inode, so any `rm -rf .next` (a routine part of clearing a stale cache) destroys it, silently re-exposing the project until someone remembers to re-apply it.

**Fix attempt #2 (looked like it worked, silently did not — Next's `distDir` config):**
```js
// next.config.mjs — DOES NOT WORK, kept here as a warning
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
}
export default nextConfig
```
This was believed fixed and reported as such — wrongly. **Next.js's `distDir` does not support absolute paths.** Passed `/tmp/nextbuild/copycats`, Next silently stripped the leading slash and resolved it *relative to the project root* — actually writing to `Copycats/tmp/nextbuild/copycats/`, still fully inside the Dropbox-synced folder the entire time. Every verification during that period (`curl` returning 200, no module errors in a short test window) was real but meaningless — it just meant corruption hadn't struck *yet* in that narrow test, not that the directory was actually outside Dropbox's reach. This is why Firefox kept crashing even after the fix was reported done. Lesson: when "moving a path outside a directory," verify by checking *where bytes actually land* (`ls`/`find` the claimed destination and confirm files exist there, then confirm nothing new appears back in the original directory) — not just "did it stop crashing during my test," which proves nothing over a short window.

**Actual fix — symlink `.next` itself to a location outside Dropbox:**
```bash
mkdir -p /tmp/nextbuild/<game>
ln -s /tmp/nextbuild/<game> <game>/.next
```
No `next.config.js` changes needed — Next just uses the default `distDir: ".next"`, and the OS resolves the symlink transparently, so the actual bytes land at `/tmp/nextbuild/<game>` (outside any Dropbox-synced folder) while Next.js/webpack behave exactly as if `.next` were a normal local directory.

This has one extra wrinkle worth knowing: doing *only* this produces a **new, different** `Cannot find module 'react/jsx-runtime'` / `Cannot find module 'next/dist/compiled/...'` error, unrelated to Dropbox. Node's `require()` resolves symlinks to their real physical path and then walks *up that real path's ancestry* looking for `node_modules` — and `/private/tmp/nextbuild/<game>/...` has no `node_modules` anywhere above it, whereas the project's real location (`Games/<game>/...`) does (this monorepo shares one `node_modules` at the `Games/` root). Fixed with one additional shared symlink that every game's build directory inherits through its own ancestry:
```bash
ln -s /Users/jack/.../Claude/Games/node_modules /tmp/nextbuild/node_modules
```
(`/tmp/nextbuild` is the shared parent of every game's `/tmp/nextbuild/<game>` build dir, so this one symlink covers all of them — no per-game duplicate needed.)

**Critical operational rule this creates — do not `rm -rf .next` anymore:** `.next` is now a symlink, not a directory. `rm -rf .next` deletes the symlink itself; if a dev server is then started, Next.js will happily `mkdir` a brand new *real* `.next` directory in its place — silently back inside Dropbox, fully unprotected, with no error or warning that anything changed. **To force a clean rebuild, clear the symlink's *target* instead: `rm -rf /tmp/nextbuild/<game>/*`, never `rm -rf <game>/.next`.** If `.next` is ever accidentally deleted, recreate the symlink (`ln -s /tmp/nextbuild/<game> <game>/.next`) before starting the dev server again — check `ls -la <game>/.next` first if in doubt; it should show `-> /tmp/nextbuild/<game>`, not appear as a plain directory.

**Fixed in:** `.next` symlinked to `/tmp/nextbuild/<game>` (plus the shared `/tmp/nextbuild/node_modules` symlink) for all 24 real projects in the catalog, 2026-08-27: Copycats, SoClover, GameOfWhat, Codenames, Decrypto, Typecast, Fishbowl, ReverseCharades, AlphaJam, Drawful, SamePage, SoundBoard, Telestrations, WhatOnEarth, Avalon, ExquisiteCorpse, FirstToWorst, HearingVoices, JackGames, MrWhite, SecretPhrase, StyleGuide, ThingsInRings, WordBirds. (`Copycats.backup` deliberately skipped — not a live project.) The `distDir`/`NEXT_DIST_DIR` config and `.env.local` entries from fix attempt #2 were reverted since they never worked and are no longer needed — no `next.config.js` changes are required for this fix at all. Any new game created after this date needs the same treatment; it isn't automatic.

**Prevention:** This is a monorepo-wide risk — every game in this repo is equally exposed since they all live under the same Dropbox-synced root; the remaining ~12 untouched games should get the same `.next` symlink treatment before anyone hits this with them. **If a bug looks flaky/intermittent with no error and the code has been triple-checked as correct, check the dev-server console log for `Cannot find module` or a Fast-Refresh crash loop *before* spending more time on the application code.** And more generally: **when a fix claims to move something outside a directory, verify by inspecting the actual filesystem location the bytes land in — not just "the symptom stopped during my test."** A short verification window proved nothing here twice in a row (`xattr`, then `distDir`) before the actual cause of each failure was found by checking where the files really were.

---

## `supabase.rpc(...)` Silently Never Sends Its Request When the Result Isn't Consumed

**Symptom:** A `supabase.rpc(...)` call written as a bare statement (no `await`, no `.then()`) never reaches the network — not a rejected promise, not a console error, not a failed request in the Network tab. It simply doesn't happen. Any code whose correctness depends on that call succeeding (an auto-advance timer, a fire-and-forget analytics ping, a "nudge" broadcast) looks completely broken with zero diagnostic signal: the surrounding component's state is provably correct up to the call site, and then nothing.

**Example (Copycats/SoClover/GameOfWhat, 2026-08-26/27):** A self-submit-on-timeout effect was written as:
```js
supabase.rpc("cc_submit_answer", { p_code: code, p_player_id: myId, p_round: game.current_round, p_answer: "" })
```
A monkey-patched spy on `window.__SB.rpc` proved the effect's callback *was* running and *was* calling `.rpc()` — over 100 times across a 25-second stuck round — yet the corresponding database row never appeared, and Supabase's edge request logs showed zero incoming requests for that endpoint the entire time. Manually calling the exact same client method (`window.__SB.rpc("cc_submit_answer", {...})`, awaited) from the browser console, in the same tab, with the same arguments, worked instantly. The only difference was that the manual test consumed the returned value and the effect's code didn't.

**Cause:** `supabase-js`'s `.rpc()` (like the rest of its query builder — `.select()`, `.insert()`, `.update()`, etc.) returns a **thenable builder object, not an already-in-flight promise**. The actual `fetch()` is deferred until something drives the thenable — `await`, `.then()`, or `.catch()`. A bare `supabase.rpc(...)` statement constructs the request object and then immediately discards it without ever triggering the underlying HTTP call. This is easy to miss because the exact same code pattern (`supabase.rpc(...)`, unawaited, fire-and-forget) is *correct and common* elsewhere in this codebase for calls that chain `.then()` — e.g. `supabase.rpc("get_random_ideas", {...}).then(({ data }) => ...)` — so a bare, un-chained call doesn't stand out as obviously wrong on read-through, and there's no lint rule or TypeScript signal to catch it.

To make it worse in this specific case: every debug session that added `.then()` to inspect the result *incidentally fixed the bug*, and removing the debug logging afterward *reintroduced it* — producing exactly the "works when I'm watching, breaks when I'm not" pattern that's hardest to diagnose, since the act of instrumenting the code changes its behavior.

**Fix:** Never leave a `supabase.rpc(...)` (or any Supabase query builder call) as a bare, undriven statement. At minimum, chain `.then(() => {})` to force it to fire; better, consume and check the error:
```js
supabase.rpc("cc_submit_answer", { ... })
  .then(({ error }) => { if (error) console.error("[copycats] auto-submit failed", error) })
```

**Fixed in:** `cc_force_advance_question_writing`/`cc_force_advance_answering`/`cc_submit_question`/`cc_submit_answer` calls and `soclover_force_advance_clues`/`soclover_submit_clues` and `gow_force_advance_answering`/`gow_submit_answer` and `dc_force_advance_clue` call sites in Copycats/SoClover/GameOfWhat/Decrypto's `app/[code]/play/page.js`, 2026-08-27.

**Prevention:** Grep for `supabase\.(rpc|from)\(` and verify every match either has `await` in front of it, ends the statement with `.then(` or `.catch(`, or is explicitly stored in a variable that's driven later (e.g. queued via `.then()` chaining onto a ref, as Decrypto's `persistQueueRef` pattern does). A bare call with no continuation is very likely a bug. When writing new fire-and-forget Supabase calls, default to `.then(() => {})` even when you don't care about the result — it costs nothing and guarantees the request is actually sent.

---

## An Unguarded, Repeatedly-Firing Auto-Submit Effect Raced a Counter-Style RPC Through Every Remaining Step

**Symptom:** A multi-stage game (four rounds/boards/questions in sequence) skips straight from an early stage to fully finished — a "final score" or equivalent end screen — within a second or two of a timer-driven auto-submit firing, with every intermediate stage showing zero real interaction (0 points, no guesses, nothing scored). Supabase request logs show a tight burst of repeated calls to the same submit RPC, all within about a second, from the same one or two players — not the steady one-call-per-player pattern a normal round produces.

**Example (SoClover, 2026-08-27):** 4-player game, 2 players submitted real clue boards, 2 timed out and were auto-submitted blank (see the self-submit design elsewhere in this doc). The very next screen was the game's *Final Score* page — `0 out of 20 possible points`, every board listed as "guessed" for 0 pts — despite every `soclover_boards` row still showing `status = 'guessing'` (never actually scored) and zero calls to the guess-submission or ready-to-advance RPCs in the request logs. `current_board_index` had jumped straight to 4 (past the last board) off the back of a single burst of 6 `soclover_submit_clues` calls landing within about half a second.

**Cause:** The client's self-submit-on-timeout effect (see the "wait for N submissions" design elsewhere in this doc) re-runs on every tick of its 250ms local clock, and only stops calling the submit RPC once its *local* copy of the player's board shows `status === "submitted"` — which requires a realtime or poll refresh to arrive first. In the gap between firing the RPC and that refresh landing, the effect fires again, and again, every 250ms, for the same player. Each of those redundant calls independently satisfies `soclover_submit_clues`'s "has everyone submitted?" check (since `clues_submitted` stays `true` forever once set) and calls `soclover_next_board()` again. `soclover_next_board()` was written to unconditionally advance the board index by one whenever the game's phase is `'guessing'` — it has no way to distinguish "this is the genuine transition out of clue-writing" from "this is a stale duplicate call arriving after the real one already advanced the game." So a handful of redundant submit calls, all landing within the ~250ms window before local state catches up, walked the counter through every remaining board with nobody ever actually guessing anything.

This is a general risk with any *counter-style* advance function (increment-and-check, rather than idempotent-set) called from client code that isn't itself guaranteed to fire at most once. `cc_submit_question`/`cc_submit_answer`/`gow_submit_answer`'s phase transitions happen to be safe against the same repeated-firing pattern only because they do a flat `UPDATE ... SET phase = 'voting'` (setting to a fixed value is idempotent no matter how many times it's called) rather than incrementing anything — this was luck, not a design guarantee, and the underlying repeated-firing behavior existed identically in all of them.

**Fix:** Two layers, since either alone leaves a gap:
1. **Server-side idempotency guard** (the one that actually matters): `soclover_submit_clues` now only calls `soclover_next_board()` when the game is still genuinely in `clue_writing` phase at the moment of the call — a redundant call arriving after the real transition already happened sees `phase = 'guessing'` and skips the advance entirely, no matter how many times it fires.
2. **Client-side one-attempt guard** (defense in depth / reduces waste): each self-submit effect now records a ref (keyed by the round/board/question identity) the first time it fires, and skips re-sending the RPC on subsequent ticks once that key matches — added to Copycats, SoClover, and GameOfWhat's self-submit effects uniformly, not just the one that actually broke.

**Second call site, missed in the first pass (found 2026-08-27, same day):** `soclover_force_advance_clues` — the *separate* closed-tab-fallback RPC — has the identical shape and was **not** covered by the fix above: it reads the game row once at the top (`v_game.phase`), does its blank-filling work, and then unconditionally calls `soclover_next_board()` at the bottom *without re-checking phase*. Multiple tabs' fallback effects poll this RPC every 250ms with no dedup of their own (unlike the self-submit effect, this one was deliberately left un-ref-guarded since it's meant to keep retrying until it succeeds). Under Read Committed isolation, two overlapping calls can each read `phase = 'clue_writing'` before either commits; the first to actually execute its blank-fill + `next_board()` call wins the transition, but the *second* call's own stale top-of-function phase check has already passed — its `next_board()` invocation does a **fresh** read (not the caller's stale `v_game`), sees the transition the first call just made, and — since `next_board()` treats any `phase = 'guessing'` state as "advance to the next board" — immediately skips the board that was just presented, before anyone could guess it. Reproduced by loading all 4 tabs simultaneously with 3 sharing an identical deadline; fixed with the same fresh-recheck pattern as `soclover_submit_clues`: re-`SELECT phase` immediately before calling `soclover_next_board()`, not the value cached from the top of the function.

**Fixed in:** `soclover_submit_clues` and `soclover_force_advance_clues` (RPCs), and the self-submit `useEffect`s in Copycats/SoClover/GameOfWhat's `app/[code]/play/page.js`, 2026-08-27.

**Prevention:** Any RPC that *advances a counter or index* (as opposed to setting a fixed end value) must never be called from a path that isn't guaranteed to fire at most once per transition — either guard the call site's own re-entrancy, or make the RPC re-check the precondition that justified the advance in the first place (as done here) rather than trusting the caller. When writing a new auto-fire effect (timer-driven or otherwise) that calls a mutating RPC, always ask "what happens if this fires 10 times in the next second before I find out it worked?" — an idempotent `UPDATE ... SET x = fixed_value` shrugs it off; an `UPDATE ... SET x = x + 1` or a call to an increment-style function does not. And once you've found one caller of a shared counter-advance function with this bug, **grep for every other caller of that same function** — `soclover_next_board()` is called from three places (`soclover_submit_clues`, `soclover_force_advance_clues`, `soclover_mark_ready`), and fixing the first one found is not the same as fixing the underlying risk in the other two. This bug was reported fixed once already this session, then reappeared from the second, unaudited call site — the third (`soclover_mark_ready`, guarded with `SELECT ... FOR UPDATE` instead of a fresh-phase-recheck, since it has no phase check to begin with) was fixed proactively once the pattern was recognized, not because it had already broken.

---

## A Board With No Real Clues Was Still Presented for Guessing

**Symptom:** In SoClover, a player is asked to guess a board whose clues are all the auto-submitted placeholder text (`(no clue)` in all four positions) — there is nothing real to guess from, so the round is a dead loss no matter what they do.

**Example (SoClover, 2026-08-27):** 4-player game, timer on, one player's clue-writing timed out and was auto-blank-filled (see the self-submit design elsewhere in this doc). When that player's board came up in the guessing rotation, the game presented it exactly like a normal board — "Test1's board," guesser dragging cards against four `(no clue)` labels — instead of recognizing there was nothing to guess and moving on.

**Cause:** `soclover_next_board()` (which walks the game through each player's board in turn) had no concept of "this board has no real content" — it advanced the index and presented whatever board was next unconditionally, whether or not its owner ever actually wrote clues.

**Fix:** `soclover_next_board()` now checks each candidate board's clues before presenting it; if all four are the `(no clue)` placeholder, it auto-scores that board `complete` at 0 points and advances directly to the next one, looping past any number of consecutive blank boards (including straight through to `finished` if the last board(s) are blank) without ever showing it to a guesser.

**Fixed in:** `soclover_next_board` (RPC), 2026-08-27.

**Prevention:** Whenever a game auto-fills a placeholder for a missing submission (a blank answer, a `(no clue)` board, a skipped turn), audit every *downstream* screen that later consumes that content — not just the screen where the blank was created. A blank is fine to insert for bookkeeping purposes, but showing it to another player as if it were real content (an empty voting option, an unguessable board, a silent teammate's "clue") is a distinct bug from the auto-fill itself and needs its own check at each place the content resurfaces.

---

## The Idle-Gate Modal Blocks the Screen But Doesn't Actually Stop Timer-Driven Background Activity

**Symptom:** An AFK player's tab correctly shows the "Still there?" idle modal after the configured timeout, and the main realtime connection/poll are correctly torn down — but the game keeps progressing on its own in the background anyway (rounds auto-advance, answers get auto-submitted) using stale state from before the tab went idle, defeating the entire purpose of the idle gate (preventing an abandoned tab from burning Supabase egress/driving the game unattended).

**Cause:** `useIdleGate()`'s `isIdle` flag was only wired into the *one* main "connect/poll" `useEffect` that every game has (the one with the realtime channel subscription and the 60s poll interval). Any *other* effect in the same file that independently runs on its own `setInterval`/`setTimeout` and calls Supabase — a round timer, a countdown-to-start, an auto-submit-on-expiry handler, a periodic clock-sync ping — has no reason to know about `isIdle` unless it's explicitly checked, since it's a completely separate effect with its own dependency array. The idle gate was built once and wired into the connect effect everywhere it was added; nobody went back and checked whether a given game *also* had a second, independent timer-driven effect that needed the same treatment.

**Example (this repo, 2026-08-27):** Found in 11 games total. First 5 (Copycats, SoClover, GameOfWhat, Codenames, Decrypto) via the round-timer/self-submit work done earlier the same day. A follow-up audit of the rest of the catalog turned up 6 more with the identical gap: AlphaJam (`syncClock`, a 60s clock-drift-correction ping to `server_now`), Drawful (drawing-timer auto-submit), SamePage (answering-timer auto-submit + force-shrug), SoundBoard (countdown/sounds-phase auto-advance), Telestrations (drawing/sentence-timer auto-submit), and WhatOnEarth (two separate instances — a ready→playing countdown, and a separate `setTimeout`-based intermediate→playing auto-advance).

**Fix:** Add `isIdle` (already available in every game via `useIdleGate()`, called once near the top of the component) to the early-return guard of every recurring timer effect that fires a Supabase call — both the "tick" effect that drives the countdown display *and* the "on expiry, submit/advance" effect that fires the RPC, plus `isIdle` in each one's dependency array. Gating just the tick effect is often enough on its own (since the expiry effect typically depends on the frozen tick value and won't re-evaluate), but gate both explicitly — relying on one to transitively freeze the other is exactly the kind of "indirect, implicit" coupling this codebase has been bitten by before (see the counter-advance-RPC entry above).

**Fixed in:** Copycats/SoClover/GameOfWhat/Codenames/Decrypto (`app/[code]/play/page.js`, earlier same day) and AlphaJam/Drawful/SamePage/SoundBoard/Telestrations/WhatOnEarth (`app/[code]/play/page.js`), 2026-08-27.

**Prevention:** When adding `useIdleGate` to a new game (or auditing an existing one), don't just check that the main connect/poll effect is gated — grep the whole file for every `setInterval(` and `setTimeout(` call and verify each one that can reach a `supabase.rpc(...)` or `supabase.from(...)` call also checks `isIdle`. A lobby page's single poll interval living inside the gated connect effect is the common case and is usually fine; a play page's round/turn/countdown timer is almost always a *separate* effect and needs its own explicit check.

---

## FooterButton Stuck on "Loading…" Because It Was *Reused* Across a Phase Change (Not Unmounted)

**Symptom:** A player lands on the next screen with the footer button stuck on "Loading…" and disabled, so they can't act at all. No network request is ever made from that click (server logs show nothing), which makes it look like the tap did nothing. Crucially it hits **only one player per transition** — everyone else is fine — so it reads as random/intermittent.

**Example (Nominations, 2026-09-01):** Whoever's "Next round →" tap crossed the 50% ready threshold landed on the next round's voting screen with "Loading…" stuck in the footer, unable to vote. Same bug in the other direction for the last voter (their vote flips voting → reveal).

**Cause:** This is *not* the "guard silently no-ops" class, and not "component fails to unmount within a screen" — both of which were already fixed here. The two screens either side of a phase change each rendered a `<FooterButton>` **in the same position in the same parent** (a shared `Shell` → `Footer` wrapper):

```jsx
// reveal screen                          // next round's voting screen
<Shell footer={<FooterButton>Next round →</FooterButton>}>
<Shell footer={<FooterButton>Lock it in</FooterButton>}>
```

React reconciles by type + position, so it saw `FooterButton` → `FooterButton` and **reused the existing instance instead of remounting it**, preserving its internal `loading` state. Since `FooterButton` deliberately never resets loading on success (it relies on unmounting — see the "never reset loading on success" rule), it stayed `loading = true` forever on the new screen.

Why it only hits one player: everyone whose click *doesn't* cross the threshold first re-renders into the "N / M ready…" status `<div>`, which is a different element type in that slot, so their button genuinely unmounts and the state clears. Only the player who triggers the phase change goes button → button directly.

**Fix:** Key the footer slot by which screen it belongs to, forcing a real remount whenever the screen changes:
```jsx
<Footer ...>
  <Fragment key={footerKey}>{footer}</Fragment>
</Footer>
```
with each screen passing a distinct `footerKey` (`vote-${round.id}`, `reveal-${round.id}`, `assign-target-${task.id}`, …).

**Fixed in:** Nominations `app/[code]/play/page.js`, 2026-09-01.

**Prevention:** Any shared layout wrapper that renders a caller-supplied action button in a fixed slot needs that slot keyed per screen — otherwise every pair of screens using the same button component inherits each other's loading/disabled state. Grep for a layout component that takes a `footer`/`actions`/`children` prop and renders it in the same position across different phases. Repro trick: the bug only appears for the player whose action *causes* the phase change, so test that specific actor, not just any player.
