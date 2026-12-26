from datetime import timedelta
from types import SimpleNamespace as Obj

import pytest
from app.models import now
from app.rules import allowed_next, reasons


@pytest.mark.parametrize(
    "change,branch,offset,match",
    [
        ({}, ["CSE"], -1, None),
        ({"cgpa": 7.99}, ["CSE"], -1, "CGPA"),
        ({}, ["ISE"], -1, "branches"),
        ({"grad_year": 2029}, ["CSE"], -1, "Graduation"),
        ({"backlogs": 2}, ["CSE"], -1, "backlogs"),
        ({"verified": False}, ["CSE"], -1, "verification"),
        ({}, ["CSE"], 0, "deadline"),
        ({}, ["CSE"], 1, "deadline"),
    ],
)
def test_boundaries(change, branch, offset, match):
    profile = Obj(
        **(
            dict(cgpa=8, branch="CSE", grad_year=2028, backlogs=1, verified=True)
            | change
        )
    )
    at = now()
    out = reasons(
        profile,
        Obj(deadline=at),
        Obj(min_cgpa=8, max_backlogs=1, grad_year=2028),
        branch,
        at + timedelta(seconds=offset),
    )
    assert (len(out) == 1 and match in out[0]) if match else not out


def test_terminal_stages():
    assert not allowed_next("Selected") and not allowed_next("Rejected")
    assert "Selected" not in allowed_next("Applied")
