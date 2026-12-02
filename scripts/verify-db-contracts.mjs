/**
 * Contract verification script for RoomBook Supabase Cloud DB / RLS / RPCs.
 * Uses Node native fetch so it inspects raw HTTP statuses (200/400/403/409)
 * directly against Supabase Auth + PostgREST without frontend dependencies.
 *
 * Required env vars (never prefix with VITE_):
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY
 *   TEST_STUDENT_A_EMAIL / TEST_STUDENT_A_PASSWORD
 *   TEST_STUDENT_B_EMAIL / TEST_STUDENT_B_PASSWORD
 *   TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
 */

import assert from "node:assert/strict";

const REQUIRED_ENV = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "TEST_STUDENT_A_EMAIL",
  "TEST_STUDENT_A_PASSWORD",
  "TEST_STUDENT_B_EMAIL",
  "TEST_STUDENT_B_PASSWORD",
  "TEST_ADMIN_EMAIL",
  "TEST_ADMIN_PASSWORD",
];

function getEnvOrFail() {
  const missing = REQUIRED_ENV.filter((k) => !process.env[k]?.trim());
  if (missing.length > 0) {
    console.error(
      `Missing required environment variables for live Supabase contract check:\n  - ${missing.join("\n  - ")}`
    );
    process.exit(1);
  }
  return {
    url: process.env.SUPABASE_URL.replace(/\/+$/, ""),
    anonKey: process.env.SUPABASE_ANON_KEY,
    studentA: {
      email: process.env.TEST_STUDENT_A_EMAIL,
      password: process.env.TEST_STUDENT_A_PASSWORD,
    },
    studentB: {
      email: process.env.TEST_STUDENT_B_EMAIL,
      password: process.env.TEST_STUDENT_B_PASSWORD,
    },
    admin: {
      email: process.env.TEST_ADMIN_EMAIL,
      password: process.env.TEST_ADMIN_PASSWORD,
    },
  };
}

function getVnDatePlusDays(deltaDays) {
  const target = new Date(Date.now() + deltaDays * 86400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(target);
  const y = parts.find((p) => p.type === "year").value;
  const m = parts.find((p) => p.type === "month").value;
  const d = parts.find((p) => p.type === "day").value;
  return `${y}-${m}-${d}`;
}

function vnIso(dateStr, hour, minute = 0) {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${dateStr}T${hh}:${mm}:00+07:00`;
}

async function signIn(cfg, creds) {
  const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: cfg.anonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(creds),
  });
  const body = await res.json();
  assert.equal(
    res.status,
    200,
    `Failed to sign in ${creds.email} (status ${res.status}): ${JSON.stringify(body)}`
  );
  return { token: body.access_token, userId: body.user.id };
}

async function rest(cfg, path, { method = "GET", token, body } = {}) {
  const headers = {
    apikey: cfg.anonKey,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, body: json };
}

async function main() {
  const cfg = getEnvOrFail();
  const createdIds = [];
  const testDate = getVnDatePlusDays(2);
  const pastDate = getVnDatePlusDays(-1);
  const farDate = getVnDatePlusDays(16);

  console.log(`Running RoomBook DB contract tests for VN date ${testDate}...`);

  const studentA = await signIn(cfg, cfg.studentA);
  const studentB = await signIn(cfg, cfg.studentB);
  const admin = await signIn(cfg, cfg.admin);

  try {
    // 1. Rooms seeded & public_active_bookings hides PII
    const roomsRes = await rest(cfg, "rooms?select=*&order=sort_order.asc");
    assert.equal(roomsRes.status, 200, "Anon must be able to read rooms");
    assert.deepEqual(
      roomsRes.body.map((r) => r.id),
      ["a", "b", "c"],
      "Must contain fixed rooms a, b, c"
    );
    console.log("PASS [1/8] Fixed rooms a/b/c readable publicly");

    // 2. Direct client INSERT into bookings blocked by RLS
    const directInsert = await rest(cfg, "bookings", {
      method: "POST",
      token: studentA.token,
      body: {
        room_id: "a",
        user_id: studentA.userId,
        title: "Direct insert attempt",
        start_at: vnIso(testDate, 8),
        end_at: vnIso(testDate, 9),
      },
    });
    assert.ok(
      directInsert.status === 401 || directInsert.status === 403,
      `Direct bookings insert must be blocked, got ${directInsert.status}`
    );
    console.log("PASS [2/8] Direct client INSERT into bookings blocked");

    // 3. Valid create_booking (AC-01) & public view PII check (AC-13)
    const createOk = await rest(cfg, "rpc/create_booking", {
      method: "POST",
      token: studentA.token,
      body: {
        p_room_id: "a",
        p_start_at: vnIso(testDate, 9),
        p_end_at: vnIso(testDate, 11),
        p_title: "Contract test React group",
      },
    });
    assert.equal(createOk.status, 200, `Expected 200, got ${createOk.status}: ${JSON.stringify(createOk.body)}`);
    const bookingA1 = createOk.body;
    createdIds.push({ id: bookingA1.id, token: admin.token });

    const pubView = await rest(cfg, `public_active_bookings?select=*&id=eq.${bookingA1.id}`);
    assert.equal(pubView.status, 200);
    assert.equal(pubView.body.length, 1);
    assert.equal("user_id" in pubView.body[0], false, "public_active_bookings must not expose user_id");
    assert.equal("email" in pubView.body[0], false, "public_active_bookings must not expose email");
    console.log("PASS [3/8] Valid create_booking & PII-free public_active_bookings");

    // 4. Overlaps rejected with 409 (AC-04); adjacent & other room allowed (AC-05, AC-06)
    const overlapCases = [
      { label: "exact", start: 9, end: 11 },
      { label: "partial", start: 10, end: 12 },
      { label: "enclosing", start: 8, end: 11 },
    ];
    for (const c of overlapCases) {
      const res = await rest(cfg, "rpc/create_booking", {
        method: "POST",
        token: studentB.token,
        body: {
          p_room_id: "a",
          p_start_at: vnIso(testDate, c.start),
          p_end_at: vnIso(testDate, c.end),
          p_title: `Overlap ${c.label}`,
        },
      });
      assert.equal(res.status, 409, `${c.label} overlap must return 409, got ${res.status}`);
      assert.ok(
        res.body?.code === "PT409" || res.body?.code === "23P01",
        `Expected PT409 or 23P01, got ${res.body?.code}`
      );
    }

    const adjacent = await rest(cfg, "rpc/create_booking", {
      method: "POST",
      token: studentB.token,
      body: {
        p_room_id: "a",
        p_start_at: vnIso(testDate, 11),
        p_end_at: vnIso(testDate, 12),
        p_title: "Adjacent slot test",
      },
    });
    assert.equal(adjacent.status, 200, "Adjacent [11:00,12:00) must succeed");
    createdIds.push({ id: adjacent.body.id, token: admin.token });

    const otherRoom = await rest(cfg, "rpc/create_booking", {
      method: "POST",
      token: studentB.token,
      body: {
        p_room_id: "b",
        p_start_at: vnIso(testDate, 9),
        p_end_at: vnIso(testDate, 11),
        p_title: "Other room same hour",
      },
    });
    assert.equal(otherRoom.status, 200, "Other room same hour must succeed");
    createdIds.push({ id: otherRoom.body.id, token: admin.token });
    console.log("PASS [4/8] Overlaps -> 409; adjacent & different room -> 200");

    // 5. Invalid payloads rejected with 400 / 22023 (AC-07)
    const invalidCases = [
      { label: "half-hour 09:30", start: vnIso(testDate, 9, 30), end: vnIso(testDate, 10, 30), title: "Half hour" },
      { label: "start >= end", start: vnIso(testDate, 15), end: vnIso(testDate, 15), title: "Equal time" },
      { label: "duration > 3h", start: vnIso(testDate, 13), end: vnIso(testDate, 17), title: "Four hours" },
      { label: "outside hours", start: vnIso(testDate, 20), end: vnIso(testDate, 22), title: "After close" },
      { label: "past date", start: vnIso(pastDate, 10), end: vnIso(pastDate, 11), title: "Past date" },
      { label: "beyond 14d", start: vnIso(farDate, 10), end: vnIso(farDate, 11), title: "Too far ahead" },
      { label: "short title", start: vnIso(testDate, 15), end: vnIso(testDate, 16), title: "ab" },
    ];
    for (const c of invalidCases) {
      const res = await rest(cfg, "rpc/create_booking", {
        method: "POST",
        token: studentA.token,
        body: { p_room_id: "c", p_start_at: c.start, p_end_at: c.end, p_title: c.title },
      });
      assert.equal(res.status, 400, `${c.label} must return 400, got ${res.status}: ${JSON.stringify(res.body)}`);
      assert.equal(res.body?.code, "22023");
    }
    console.log("PASS [5/8] Invalid inputs (including 09:30) rejected with 400 / 22023");

    // 6. Concurrency race test (AC-08)
    const [race1, race2] = await Promise.all([
      rest(cfg, "rpc/create_booking", {
        method: "POST",
        token: studentA.token,
        body: {
          p_room_id: "c",
          p_start_at: vnIso(testDate, 14),
          p_end_at: vnIso(testDate, 15),
          p_title: "Concurrency Race A",
        },
      }),
      rest(cfg, "rpc/create_booking", {
        method: "POST",
        token: studentB.token,
        body: {
          p_room_id: "c",
          p_start_at: vnIso(testDate, 14),
          p_end_at: vnIso(testDate, 15),
          p_title: "Concurrency Race B",
        },
      }),
    ]);
    const statuses = [race1.status, race2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409], `Parallel race must yield [200, 409], got ${JSON.stringify(statuses)}`);
    const winner = race1.status === 200 ? race1.body : race2.body;
    createdIds.push({ id: winner.id, token: admin.token });
    console.log("PASS [6/8] Concurrency race -> exactly one 200 and one 409");

    // 7. Ownership & Soft Cancel & Rebooking (AC-09, AC-10, AC-11)
    const crossCancel = await rest(cfg, "rpc/cancel_booking", {
      method: "POST",
      token: studentB.token,
      body: { p_booking_id: bookingA1.id },
    });
    assert.equal(crossCancel.status, 403, `Student B cancelling A must return 403, got ${crossCancel.status}`);
    assert.equal(crossCancel.body?.code, "42501");

    const selfCancel = await rest(cfg, "rpc/cancel_booking", {
      method: "POST",
      token: studentA.token,
      body: { p_booking_id: bookingA1.id },
    });
    assert.equal(selfCancel.status, 200);
    assert.equal(selfCancel.body.status, "cancelled");
    assert.equal(selfCancel.body.cancelled_by_role, "student");

    // Double cancel rejected (Review Focus #5)
    const doubleCancel = await rest(cfg, "rpc/cancel_booking", {
      method: "POST",
      token: studentA.token,
      body: { p_booking_id: bookingA1.id },
    });
    assert.equal(doubleCancel.status, 400);

    // Rebooking the cancelled slot succeeds (AC-10)
    const rebook = await rest(cfg, "rpc/create_booking", {
      method: "POST",
      token: studentB.token,
      body: {
        p_room_id: "a",
        p_start_at: vnIso(testDate, 9),
        p_end_at: vnIso(testDate, 11),
        p_title: "Rebooked after cancel",
      },
    });
    assert.equal(rebook.status, 200, "Rebooking a cancelled slot must succeed");
    createdIds.push({ id: rebook.body.id, token: admin.token });
    console.log("PASS [7/8] Ownership 403, self soft-cancel, double-cancel block & rebooking");

    // 8. Admin cancel with reason (AC-12)
    const adminCancel = await rest(cfg, "rpc/cancel_booking", {
      method: "POST",
      token: admin.token,
      body: { p_booking_id: rebook.body.id, p_reason: "Bảo trì phòng đột xuất" },
    });
    assert.equal(adminCancel.status, 200);
    assert.equal(adminCancel.body.status, "cancelled");
    assert.equal(adminCancel.body.cancelled_by_role, "admin");
    assert.equal(adminCancel.body.cancel_reason, "Bảo trì phòng đột xuất");
    console.log("PASS [8/8] Admin cancel with optional reason succeeded");

    console.log("ALL ROOMBOOK DB CONTRACT TESTS PASSED.");
  } finally {
    // Cleanup any remaining active test bookings
    for (const item of createdIds) {
      await rest(cfg, "rpc/cancel_booking", {
        method: "POST",
        token: item.token,
        body: { p_booking_id: item.id, p_reason: "Contract test cleanup" },
      });
    }
  }
}

main().catch((err) => {
  console.error("DB CONTRACT TEST FAILED:", err);
  process.exit(1);
});
