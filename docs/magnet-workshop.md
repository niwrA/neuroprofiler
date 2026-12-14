# Magnet Workshop — deterministic board puzzles

Open **Discover → Games → Magnet Workshop**. This is a separate, untimed puzzle, not a Memory Garden variation or a diagnostic test. Push steel crates onto every socket. Players can skip to any of nine authored boards, step back with Undo, restart, or leave without committing anything. The move/push counters are descriptive gameplay feedback for the round only. There are no hints, grades, timer, replay upload, profile records, or evidence outcomes. A completed board displays the moves and pushes remaining in the final attempt after any undone moves, separately from all explicit restarts and successful undos since that board was opened. Help does not affect the counters, and switching levels starts fresh. This does not count mistakes or infer skill. Level completion and these counters are retained only while the puzzle screen is open.

## Rules and progression

1. **The loading bay:** learn how to move the rover and push rather than pull.
2. **Around the corner:** walk around the crate to change the direction of your push.
3. **First pulse:** pushing a plastic block triggers a magnet even if the rover never touches the steel.
4. **The long reach:** use a longer field across empty cells.
5. **Pulse twice:** feel the one-cell limit over two separate pushes.
6. **Like poles:** a one-cell fixed magnet repels the sliding magnet; that relocation enables steel attraction on the next pulse.
7. **Turning point:** a sliding magnet and a fixed pivot provide a multi-step route for a steel crate.
8. **Screen door:** set up the movable plastic screen and make use of long reach.
9. **The switchyard:** solve interacting forces with two crates and two sockets; a witness needs seven pushes and positional setup across the board.

Walk one neighboring cell or push exactly one movable piece into a free neighboring cell. Walking does not trigger a pulse. At each successful push, rotate pivots first, all from the same pre-pulse arrangement. A pivot's plus end faces the closest visible magnet in its range along a cardinal ray; on ties or no match keep the current direction. The first object on each ray blocks everything beyond it. Walls and plastic are nonresponsive; plastic screens the field and still moves when pushed manually. Steel is always attracted. Magnets have an explicit plus-facing side and opposite minus side, ranges one to three cells, and a visible fixed or pivot marker as applicable. Aligned like poles repel, aligned opposite poles attract; a perpendicular pair has no direct effect. A one-cell field cannot move steel into the source magnet's occupied cell. The rover does not block the ray, but blocks movement into its own cell.

Each source/receiver interaction adds one unit of force. Equal opposite forces cancel; equal forces in perpendicular axes hold the piece, and unequal axes resolve along the stronger axis. Each receiver moves at most one cell to an empty destination in the pre-movement snapshot. No moves into a just-vacated cell and no collisions: if two pieces want the same destination both stay. Check all sockets after the pulse, not during the initial push. References are stable for the current rules revision, `magnet-workshop.v1`.

## Reading the board

The real play board now fills a dedicated viewport and scales by both the available width and height; the game controls and next-level action remain on screen. Optional rules and a textual board, including interior walls, open on demand. Polarities are rendered on opposite directions of the token, with a reach number. Dotted rays show current line of sight, including explicit wall/plastic stops, using the same trace as the engine. They are **not a preview of the next move**; a push may move a screen or turn a pivot first. The Fields control toggles the rays. The rover slides on moves, pieces slide on manual pushes and magnetic displacements, and pivot/pulse feedback follows the same resolved action. Reduced-motion mode skips animation without changing the action or feedback.

## Functional contracts and scope

`game.magnet-workshop.levels` returns the exact catalog and ruleset. `game.magnet-workshop.replay` validates a level ID and a bounded cardinal input sequence (at most 400), then returns the board, counters, win state and last outcome. Blocked movement leaves the board untouched; a malformed direction, excessive history or unknown board is refused. Replaying a shorter history implements Undo using the same domain rules, not a second solver in the UI. Both operations are pure queries, not profile mutations. The interface exposes keyboard arrows, 44 px direction buttons, tap/click and a text description of current pieces and sockets. Shape/letters/marks distinguish pieces without relying on color. Physical iOS, magnification and assistive-technology testing remain open.

## Separate measurement design candidate

The visible-rule campaign exposes board consequences and restart/undo because consequences are intrinsic to the puzzle. A later short, distinct visible-rule task could ask someone to commit a plan or prediction on a fresh board *before* running it; separate efficient paths, final accuracy, extra moves and dead ends from potentially confounding motor, reading and interface demands, and avoid using free-play scores as data. A rule-discovery task would instead allow controlled experiments on training boards, then lock a prediction on a fresh transfer board before any outcome is revealed. Record which rules were shown, ruleset, level family and assistance provenance as separate conditions, and never pool the two protocols without evidence. Neither task is implemented, persisted or validated here.
