# Feature Specification: Meeting Action Tracker (MAT)

**Feature Branch**: `master` (no separate feature branch was created; no branch hook is configured)

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "Build the Meeting Action Tracker (MAT): a small, shared meeting and task tracker with six screens (name entry, shared calendar, create meeting, meeting details, my tasks Kanban, previous meetings), no authentication, shared data across browsers and devices. A demonstration application, not a production system."

## Overview

MAT is a small demonstration application that lets a group of people share meetings and the action
items (tasks) that come out of them. There is no login, password, or role: a person simply types
their name, and that name identifies them. Meetings and tasks are visible to everyone who opens the
application, in any browser or on any device. Each person has a personal board showing only the
tasks assigned to their name, and they can move a task between To Do, In Progress, and Completed.

The application has six screens: Name Entry, Calendar, Create Meeting (a pop-up), Meeting Details,
My Tasks, and Previous Meetings. The main navigation contains exactly three items: Calendar,
My Tasks, and Previous Meetings.

## Clarifications

### Session 2026-12-01

- Q: Which meetings appear in Previous Meetings, in what order, and what can be done with them? → A (user-approved): A meeting appears when its scheduled date is earlier than the current calendar date. Meetings dated today or in the future never appear. The list includes all such meetings regardless of the current user's name, attendance, or task completion status, sorted by date with the most recent first, showing title, date, and total task count. Selecting one opens its details. Past meetings also stay visible on the shared calendar, and users can still add tasks and update task statuses for them.
- Q: Whose "today" decides what is previous? → A (default, not specified by the assignment; may be overridden): The viewer's own local calendar date.
- Q: BRD and mockup unavailable → A (user-confirmed): Continue using the official assignment requirements already provided; the limitation stays documented below.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Identify myself by name (Priority: P1)

A person opens MAT and types their name to continue. There is no account or password. Their name is
used to decide which tasks appear on their personal board. If someone else is using the same
device, a "Not you? Switch" link lets the name be changed.

**Why this priority**: Every other screen depends on knowing the current name (My Tasks filtering). Without it nothing else can be demonstrated.

**Independent Test**: Open the application with no name set, enter "Sheba", press Continue, and confirm the calendar opens and the name "Sheba" is shown. Use "Not you? Switch" and confirm the name entry screen returns.

**Acceptance Scenarios**:

1. **Given** no current name, **When** the application is opened, **Then** the Name Entry screen with a name field and a Continue button is shown and no other screen is reachable.
2. **Given** the Name Entry screen, **When** the user types "Sheba" and presses Continue, **Then** the Calendar screen opens and the current name is shown as "Sheba".
3. **Given** the Name Entry screen, **When** the user presses Continue with an empty name field, **Then** a message says a name is required and the user stays on the Name Entry screen.
4. **Given** the current name is "Sheba", **When** the user selects "Not you? Switch", **Then** the Name Entry screen is shown and the previous name is no longer the current name.
5. **Given** the user entered "Rahul", **When** they later view My Tasks, **Then** the name is matched exactly as typed ("rahul" is a different name from "Rahul").

---

### User Story 2 - Create a meeting and see it on the shared calendar (Priority: P1)

A person views a monthly calendar, moves between months, and creates a new meeting with a title, a
date, and a list of attendees. The meeting then appears on its date for every user.

**Why this priority**: Meetings are the foundation of the whole application; tasks cannot exist without them.

**Independent Test**: In one browser, create "Project Discussion" on 10 September 2026 with attendees Sheba, Rahul, and John. In a second browser, navigate to September 2026 and confirm the meeting is shown on 10 September.

**Acceptance Scenarios**:

1. **Given** the Calendar screen, **When** it is first shown, **Then** a monthly grid for the current month is displayed with previous-month and next-month controls and a "+ New Meeting" button.
2. **Given** the Calendar screen, **When** the user selects next month or previous month, **Then** the grid shows that month and meetings for that month appear on their dates.
3. **Given** the Calendar screen, **When** the user selects "+ New Meeting", **Then** a pop-up appears with fields for meeting title, meeting date, and attendee names, plus Create and Cancel buttons.
4. **Given** the Create Meeting pop-up, **When** the user adds the names Sheba, Rahul, and John as attendee tags, **Then** each appears as a tag and can be removed before the meeting is created.
5. **Given** a completed title and date, **When** the user selects Create, **Then** the pop-up closes and the meeting appears on its date on the calendar.
6. **Given** the Create Meeting pop-up with the title or date empty, **When** the user selects Create, **Then** an error message identifies the missing field, the pop-up stays open, and no meeting is created.
7. **Given** the Create Meeting pop-up, **When** the user selects Cancel, **Then** the pop-up closes and no meeting is created.
8. **Given** a meeting created by one user, **When** a different user opens the Calendar on another browser or device, **Then** the same meeting is shown on the same date.

---

### User Story 3 - View a meeting and add tasks to it (Priority: P1)

From the calendar, a person opens a meeting to see its title, date, attendees, and tasks, and adds
tasks. Each task has a title and an assignee chosen from the meeting's attendees. Anyone can add
tasks to any meeting.

**Why this priority**: Tasks are the core output of a meeting and feed the My Tasks board.

**Independent Test**: Open "Project Discussion", add "Prepare presentation" assigned to Rahul, and confirm it appears in the task list with status To Do and assignee Rahul.

**Acceptance Scenarios**:

1. **Given** a meeting on the calendar, **When** the user selects it, **Then** the Meeting Details screen shows the title, date, attendees, a task list (title, assignee, status for each task), a "+ Add Task" button, and a Back link.
2. **Given** the Meeting Details screen, **When** the user selects the Back link, **Then** the Calendar screen is shown.
3. **Given** the Meeting Details screen, **When** the user selects "+ Add Task", **Then** a form asks for a task title and an assignee, and the assignee choices are exactly the meeting's attendees.
4. **Given** the add-task form with a title and an assignee, **When** the user submits it, **Then** the task appears in the list with that assignee and the status To Do.
5. **Given** the add-task form with no title or no assignee, **When** the user submits it, **Then** an error message identifies the missing field and no task is created.
6. **Given** a user who did not create the meeting, **When** they add a task, **Then** the task is added (any user may add tasks to any meeting).
7. **Given** a task in the list, **When** the user looks for edit or delete options, **Then** none are offered.
8. **Given** a meeting with no tasks, **When** the details are shown, **Then** an empty-state message appears in place of the task list.
9. **Given** a meeting with no attendees, **When** the user tries to add a task, **Then** the user is told that an attendee is needed to assign the task and no task is created.

---

### User Story 4 - Track my tasks on a Kanban board (Priority: P1)

A person opens My Tasks and sees only the tasks assigned to their name, arranged in three columns:
To Do, In Progress, and Completed. They drag a task card into another column to change its status.
The change is saved for everyone.

**Why this priority**: This is the main value of the application and the final steps of the demonstration (status changes visible to other users).

**Independent Test**: As "Rahul", open My Tasks, drag "Prepare presentation" from To Do to In Progress and then to Completed, then open the meeting as another user and confirm the task shows Completed.

**Acceptance Scenarios**:

1. **Given** the current name is "Rahul" and three tasks exist assigned to Rahul, Sheba, and John, **When** Rahul opens My Tasks, **Then** only the task assigned to Rahul is shown, in the To Do column.
2. **Given** My Tasks is open, **When** it is shown, **Then** exactly three columns are shown: To Do, In Progress, Completed.
3. **Given** a task card in To Do, **When** the user drags it to In Progress, **Then** the card appears in In Progress and its status is saved.
4. **Given** a task card in In Progress, **When** the user drags it to Completed, **Then** the card appears in Completed and its status is saved.
5. **Given** a task moved to Completed by Rahul, **When** Sheba opens that meeting in another browser, **Then** the task shows status Completed.
6. **Given** a task card, **When** the user drops it back on the column it is already in, **Then** nothing changes.
7. **Given** a user with no assigned tasks, **When** they open My Tasks, **Then** the three columns are shown empty with a message indicating there are no tasks.
8. **Given** a status change cannot be saved, **When** the user drops the card, **Then** the card returns to its original column and an error message is shown.

---

### User Story 5 - Review previous meetings (Priority: P2)

A person opens Previous Meetings to see past meetings, each with its title, date, and number of
tasks, and opens one to see its details.

**Why this priority**: Required by the demonstration, but the application is usable for the core flow without it.

**Independent Test**: With "Project Discussion" (10 September 2026, three tasks) existing, open Previous Meetings and confirm it is listed with its date and a task count of 3; select it and confirm Meeting Details opens.

**Acceptance Scenarios**:

1. **Given** meetings dated before today exist, **When** the user opens Previous Meetings, **Then** each is listed with its title, date, and total task count.
2. **Given** the Previous Meetings list, **When** the user selects a meeting, **Then** its Meeting Details screen opens.
3. **Given** a meeting dated today or later, **When** the Previous Meetings list is shown, **Then** that meeting is not listed.
4. **Given** no previous meetings exist, **When** the user opens Previous Meetings, **Then** an empty-state message is shown.
5. **Given** a past meeting that the current user is not an attendee of and has no tasks in, **When** the user opens Previous Meetings, **Then** the meeting is still listed (no filtering by name, attendance, or completion).
6. **Given** past meetings on different dates, **When** the list is shown, **Then** they are ordered by date with the most recent first.
7. **Given** a past meeting, **When** the user browses the shared calendar to its month, **Then** the meeting is still shown on its date.
8. **Given** a past meeting's details, **When** the user adds a task or moves a task between statuses, **Then** the change is accepted and saved as for any other meeting, and the task count in the list reflects it.

---

### User Story 6 - Navigate and use on any screen size (Priority: P3)

The main navigation offers exactly Calendar, My Tasks, and Previous Meetings, and every screen
remains usable on a phone-sized and a desktop-sized window.

**Why this priority**: Supports usability but does not change the core data flow.

**Independent Test**: Resize the window between phone and desktop widths and confirm every screen can be used and the navigation contains only the three items.

**Acceptance Scenarios**:

1. **Given** the user has entered a name, **When** any main screen is shown, **Then** the main navigation contains only Calendar, My Tasks, and Previous Meetings.
2. **Given** a phone-sized window, **When** any screen is used, **Then** all of its content and actions remain reachable without the layout breaking.

---

### Edge Cases

- A name consisting only of spaces is treated as empty and is rejected.
- Names that differ only by letter case or surrounding spaces are different names; no normalization is applied.
- Two meetings may share the same title or the same date; both are shown.
- A meeting is created for a date in the past (for example the demonstration date, 10 September 2026, which is before today); this is allowed and the meeting is shown in Previous Meetings.
- The same attendee name is added twice in the Create Meeting pop-up; only one tag is kept.
- An attendee name field left empty is not added as a tag.
- Two people add tasks to the same meeting at the same time; both tasks are saved.
- A person's name matches no task assignee; My Tasks is empty, not an error.
- A task is moved by one user while another user has the same meeting open; the other user sees the new status the next time the page is loaded or refreshed.
- The shared service is slow to respond on the first request after a period of inactivity; the user sees a loading indication rather than a blank or frozen screen.
- The shared service is unavailable; the user sees an error message and no data is silently lost or invented.
- The shared service restarts; all meetings and tasks are reset, which is accepted behavior.
- The user is on the calendar in a month with no meetings; the grid is shown with no meeting entries.
- A user opens a meeting that no longer exists (for example after a reset); a "not found" message with a way back to the calendar is shown.

## Requirements *(mandatory)*

### Functional Requirements

**Name entry**

- **FR-001**: The system MUST show a Name Entry screen, with a name field and a Continue button, whenever there is no current name, and MUST NOT allow other screens to be used until a name is entered.
- **FR-002**: The system MUST require a non-empty name; an empty or whitespace-only name MUST be rejected with a visible message.
- **FR-003**: The system MUST store and compare names exactly as typed, with no case-folding or other normalization.
- **FR-004**: On Continue with a valid name, the system MUST open the Calendar screen and show the current name.
- **FR-005**: The system MUST show a "Not you? Switch" link once a name is set, which returns the user to the Name Entry screen and clears the current name.
- **FR-006**: The system MUST NOT provide login, password, registration, or user roles.

**Calendar**

- **FR-007**: The system MUST display a monthly calendar grid, initially showing the current month.
- **FR-008**: The system MUST provide previous-month and next-month navigation.
- **FR-009**: The system MUST display each meeting on its date, including several meetings on the same date.
- **FR-010**: The system MUST provide a "+ New Meeting" button on the Calendar screen.
- **FR-011**: Selecting a meeting on the calendar MUST open its Meeting Details screen.
- **FR-012**: All meetings MUST be visible to all users, across different browsers and devices.

**Create Meeting**

- **FR-013**: The system MUST present meeting creation in a pop-up containing a meeting title, a meeting date, attendee names entered as tags, a Create button, and a Cancel button.
- **FR-014**: The system MUST require a meeting title and a meeting date; if either is missing, it MUST show a message naming the missing field and MUST NOT create the meeting.
- **FR-015**: The system MUST let the user add and remove attendee tags before creating the meeting, MUST ignore empty attendee names, and MUST keep only one tag for an attendee name entered more than once.
- **FR-016**: On Create with valid input, the system MUST save the meeting, close the pop-up, and show the meeting on its date on the calendar.
- **FR-017**: On Cancel, the system MUST close the pop-up without saving anything.
- **FR-018**: The system MUST accept meeting dates in the past, the present, and the future.

**Meeting Details and tasks**

- **FR-019**: The Meeting Details screen MUST display the meeting title, meeting date, attendees, and a task list showing each task's title, assignee, and status.
- **FR-020**: The Meeting Details screen MUST provide a "+ Add Task" button and a Back link that returns to the Calendar.
- **FR-021**: Adding a task MUST require a task title and an assignee; if either is missing, the system MUST show a message and MUST NOT create the task.
- **FR-022**: The assignee of a task MUST be one of the meeting's attendees; the system MUST offer only the meeting's attendees as choices and MUST reject any other assignee.
- **FR-023**: A newly created task MUST have the status To Do.
- **FR-024**: Any user MUST be able to add tasks to any meeting; there MUST be no creator-only permission.
- **FR-025**: The system MUST NOT provide task editing or task deletion.
- **FR-026**: The system MUST show an empty-state message when a meeting has no tasks, and MUST tell the user an attendee is needed when a task is added to a meeting with no attendees.

**My Tasks**

- **FR-027**: The My Tasks screen MUST show three columns: To Do, In Progress, and Completed.
- **FR-028**: The My Tasks screen MUST show only tasks, across all meetings, whose assignee exactly matches the current name.
- **FR-029**: Each task card MUST show the task title and the title of its meeting.
- **FR-030**: Users MUST be able to drag a task card from any column to any other column to change its status.
- **FR-031**: A status change MUST be saved in the shared data and MUST be visible to every other user, including on the Meeting Details screen, the next time they load or refresh the page.
- **FR-032**: If a status change cannot be saved, the system MUST return the card to its original column and show an error message.
- **FR-033**: The system MUST show an empty-state message when the current user has no assigned tasks.

**Previous Meetings**

- **FR-034**: The Previous Meetings screen MUST list every meeting whose date is earlier than the viewer's current local calendar date, regardless of the current user's name, attendance, or task completion status, showing meeting title, meeting date, and total task count. Meetings dated today or later MUST NOT be listed.
- **FR-035**: Selecting a meeting in the list MUST open its Meeting Details screen.
- **FR-036**: The list MUST be ordered by date descending (most recent first), and MUST show an empty-state message when it has no entries.
- **FR-043**: Past meetings MUST remain visible on the shared calendar.
- **FR-044**: Users MUST be able to add tasks to, and update task statuses in, past meetings exactly as for any other meeting.

**Navigation, data, and general behavior**

- **FR-037**: The main navigation MUST contain only Calendar, My Tasks, and Previous Meetings.
- **FR-038**: Meeting and task data MUST be kept in the shared backend and MUST NOT exist only in browser storage. Only the current name may be remembered on the user's own device.
- **FR-039**: The system MAY lose all meeting and task data when the shared backend restarts; no durable storage is required.
- **FR-040**: The system MUST show a loading indication while waiting for the shared backend, and an error message if it cannot be reached.
- **FR-041**: Every screen MUST be usable at both phone-sized and desktop-sized window widths.
- **FR-042**: The system MUST NOT include authentication, user roles, notifications, comments, email integration, external calendar integration, a database, task editing or deletion, or AI features inside the application.

### Key Entities

- **Person (current name)**: A name typed by a user. Not a stored account and has no password or role. Used only to identify the current user and to match task assignees exactly.
- **Meeting**: A scheduled gathering. Attributes: title (required), date (required), attendees (a list of names, may be empty), and its tasks. Visible to everyone.
- **Attendee**: A name listed on a meeting. A task's assignee must be one of the meeting's attendees.
- **Task**: An action item belonging to exactly one meeting. Attributes: title (required), assignee (required, one of the meeting's attendees), and status (To Do, In Progress, or Completed; starts as To Do). Cannot be edited or deleted; only its status changes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The 14-step demonstration scenario (Sheba creates "Project Discussion" on 10 September 2026 with attendees Sheba, Rahul, and John and three tasks; Rahul in a second browser sees the meeting, sees only his own task, and moves it to Completed; Sheba then sees it Completed and the meeting in Previous Meetings) completes successfully from start to finish with no workaround.
- **SC-002**: A meeting created by one user appears on the calendar for a second user in a different browser on that user's next calendar load, in 100% of attempts.
- **SC-003**: A task status change made by one user is shown to a second user in a different browser on that user's next page load, in 100% of attempts.
- **SC-004**: A first-time user can enter a name and reach the calendar in under 15 seconds.
- **SC-005**: A user can create a meeting with three attendees and add three tasks to it in under 3 minutes.
- **SC-006**: 100% of attempts to create a meeting without a title or date, a task without a title or assignee, or a user name that is empty are rejected with a visible message and create no data.
- **SC-007**: On My Tasks, 0% of displayed cards belong to a name other than the current name.
- **SC-008**: Every one of the six screens can be completed end to end at a 360-pixel-wide window and at a 1280-pixel-wide window without content becoming unreachable.
- **SC-009**: Every functional requirement in this specification is traceable to at least one acceptance scenario, edge case, or scope boundary in this specification.

## Assumptions

- **Current name remembered on the device**: After the name is entered, it is remembered on that device so a page refresh does not ask again, until "Not you? Switch" is used. This is the only thing kept on the device; all meeting and task data stays in the shared backend.
- **Whitespace**: A name that is only spaces counts as empty. Otherwise the name is kept exactly as typed, including case and inner or surrounding spaces.
- **"Previous" meaning (approved assumption)**: A previous meeting is one whose date is earlier than the current calendar date. The assignment does not explicitly define this filtering; the rule was approved by the user on 2026-12-01 (see Clarifications).
- **"Today" (default, may be overridden)**: Today is the viewer's local calendar date.
- **Past dates allowed**: Meetings may be created with any date, because the demonstration date (10 September 2026) may already be past.
- **Attendees optional**: A meeting may be created with no attendees, and the creator is not added automatically. The demonstration lists Sheba explicitly.
- **Not real-time**: Changes made by other users appear on the next load or refresh of a page. Live push updates are not required.
- **Status moves**: A task may be dragged to any other column, including backward (for example Completed back to To Do).
- **Task card content**: Cards show the task title and meeting title. The assignment does not specify card content.
- **Ordering**: Tasks are listed in the order they were added. Meetings on one date are listed in the order they were created.
- **Field lengths and date format**: No specific length limits or date display format are required; sensible values are chosen at the planning stage.
- **Basic responsive design**: Usability at phone and desktop widths is enough; pixel-perfect design is not required.
- **Data reset accepted**: All data may be reset when the shared backend restarts, and the first request after a quiet period may be slow.

## Scope Boundaries

**In scope**: The six screens and three-item navigation described above; shared meetings and tasks across users and devices; required-field checks; the rule that task assignees are meeting attendees; drag-and-drop status changes saved for everyone.

**Out of scope**: Authentication and user roles; notifications; comments; email integration; external calendar integration; databases or durable storage; task editing and deletion; creator-only permissions; AI features inside the application; pixel-perfect design; real-time live updates.

**Deferred to the planning stage (not decided here)**: Technology choices, hosting, interface design of the service, and component structure. The assignment constrains these (a React frontend, a Python REST backend, in-memory storage, Vercel and Render hosting), and they are retained for `/speckit-plan`.

## Reference Material Limitations

The assignment refers to two further files that were **not available** when this specification was written:

- `Meeting-Action-Tracker-BRD.docx`
- `meeting-action-tracker-mockup.html`

This specification is based only on the requirements supplied from the official assignment PDF. The contents of those two files were **not invented**. Consequently:

- Exact visual layout, labels, colors, and spacing may differ from the mockup. This specification does **not** claim visual compliance with it.
- Any BRD detail not repeated in the assignment text is not captured here. Items that need confirmation are listed under Open Questions and in Assumptions.

## Open Questions (to confirm; no blocking clarification markers)

1. ~~Definition of "Previous Meetings"~~ **Resolved** (approved 2026-12-01; see Clarifications). Note: the demonstration's "Project Discussion" (10 September 2026) appears in Previous Meetings only when the demonstration is run after that date.
2. **Attendee requirement**: Must a meeting have at least one attendee? Assumed no.
3. **Task card content and ordering**: Are the card details and ordering assumed above acceptable? The mockup may define them.
4. **Mockup and BRD**: Do the unavailable files contain labels, validation messages, or behaviors that differ from these assumptions?
5. **"Today" reference**: Viewer's local date is assumed rather than a single fixed time zone.
