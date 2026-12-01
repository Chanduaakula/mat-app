"""The 14-step demonstration from the assignment, scripted at API level.

Two independent clients stand in for two browsers (no state is shared between them except the
backend). "Today" for Previous Meetings is passed in as the viewer's local date.
"""

TODAY = "2026-12-01"  # any date after 10 September 2026


def test_the_full_two_browser_demonstration(client, second_client):
    sheba, rahul = client, second_client

    # 1-2. Browser 1: Sheba "enters her name". There is no login, so nothing is sent to the
    #      backend; the name only decides which tasks the browser asks for.

    # 3-4. Sheba creates "Project Discussion" on 10 September 2026 with three attendees.
    created = sheba.post(
        "/api/meetings",
        json={
            "title": "Project Discussion",
            "date": "2026-09-10",
            "attendees": ["Sheba", "Rahul", "John"],
        },
    )
    assert created.status_code == 201
    meeting_id = created.json()["id"]

    # 5. She opens the meeting and creates the three tasks.
    for title, assignee in [
        ("Prepare presentation", "Rahul"),
        ("Design document", "Sheba"),
        ("Review presentation", "John"),
    ]:
        response = sheba.post(
            f"/api/meetings/{meeting_id}/tasks", json={"title": title, "assignee": assignee}
        )
        assert response.status_code == 201
        assert response.json()["status"] == "todo"

    # 6-7. Browser 2: Rahul sees the shared meeting on the calendar (September 2026).
    calendar = rahul.get("/api/meetings").json()
    assert [(m["title"], m["date"]) for m in calendar] == [("Project Discussion", "2026-09-10")]

    # 8. Rahul's My Tasks shows only his own task.
    mine = rahul.get("/api/tasks", params={"assignee": "Rahul"}).json()
    assert [(t["title"], t["status"]) for t in mine] == [("Prepare presentation", "todo")]
    task_id = mine[0]["id"]

    # 9-10. He drags it To Do -> In Progress -> Completed.
    assert rahul.patch(f"/api/tasks/{task_id}", json={"status": "in_progress"}).status_code == 200
    mine = rahul.get("/api/tasks", params={"assignee": "Rahul"}).json()
    assert mine[0]["status"] == "in_progress"
    assert rahul.patch(f"/api/tasks/{task_id}", json={"status": "completed"}).status_code == 200

    # 11-13. Back in browser 1, Sheba opens the meeting and sees Rahul's task Completed.
    detail = sheba.get(f"/api/meetings/{meeting_id}").json()
    statuses = {t["title"]: t["status"] for t in detail["tasks"]}
    assert statuses == {
        "Prepare presentation": "completed",
        "Design document": "todo",
        "Review presentation": "todo",
    }
    assert detail["attendees"] == ["Sheba", "Rahul", "John"]

    # Sheba's own board is unaffected and shows only her task.
    sheba_tasks = sheba.get("/api/tasks", params={"assignee": "Sheba"}).json()
    assert [t["title"] for t in sheba_tasks] == ["Design document"]

    # 14. The meeting appears in Previous Meetings with its total task count.
    previous = sheba.get("/api/meetings", params={"before": TODAY}).json()
    assert [(m["title"], m["date"], m["task_count"]) for m in previous] == [
        ("Project Discussion", "2026-09-10", 3)
    ]


def test_rahuls_board_never_contains_other_peoples_tasks(client, second_client):
    meeting = client.post(
        "/api/meetings",
        json={"title": "M", "date": "2026-09-10", "attendees": ["Sheba", "Rahul", "John"]},
    ).json()
    for title, assignee in [("a", "Rahul"), ("b", "Sheba"), ("c", "John"), ("d", "Rahul")]:
        client.post(f"/api/meetings/{meeting['id']}/tasks", json={"title": title, "assignee": assignee})
    mine = second_client.get("/api/tasks", params={"assignee": "Rahul"}).json()
    assert {t["assignee"] for t in mine} == {"Rahul"}
    assert [t["title"] for t in mine] == ["a", "d"]
