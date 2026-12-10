package app.volapace;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Local reminders only (AlarmManager + NotificationManager); no push service.
 * The UI sends a pool of messages with setReminder() (see web/src/core/notify.js); they are kept in
 * preferences, so the alarms work and pick the right words after a reboot or days without opening the app.
 *
 * When the daily alarm goes off, nothing is posted if today's goal is already met. Otherwise, by the days
 * since the last goal day:
 *   yesterday (or never)       a "daily" message, rotating day by day through the books being read
 *   1–2 days missed, savable   a "save" message: open the app and use streak savers
 *   longer away                a "back" message on days 2, 3, 5, 7, 14 and 30 away, then silence
 * The rescue alarm (evening) only fires while a streak is alive and today isn't done.
 * A message about a book opens that book. "Later" posts the same message again in an hour.
 */
final class Reminders {
    static final String CHANNEL = "reminders";
    static final int DAILY = 1, RESCUE = 2, SNOOZE = 3;
    private static final String PREFS = "reminders";
    private static final String[] DAYS = {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};
    private static final int[] BACK_DAYS = {2, 3, 5, 7, 14, 30};

    static void save(Context c, String json) {
        c.getSharedPreferences(PREFS, 0).edit().putString("cfg", json).apply();
        schedule(c);
    }

    static JSONObject cfg(Context c) {
        try { return new JSONObject(c.getSharedPreferences(PREFS, 0).getString("cfg", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static String iso(Calendar d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime()); }
    static String today() { return iso(Calendar.getInstance()); }

    static void schedule(Context c) {
        JSONObject cfg = cfg(c);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        cancel(c, am, DAILY); cancel(c, am, RESCUE);
        if (cfg.optBoolean("on")) {
            int[] hm = parse(cfg.optString("time", "20:00"));
            set(c, am, DAILY, next(hm[0], hm[1], cfg.optJSONObject("quiet")));
        }
        if (cfg.optBoolean("rescue")) { int[] r = parse(cfg.optString("rescueTime", "21:00")); set(c, am, RESCUE, next(r[0], r[1], cfg.optJSONObject("quiet"))); }
    }

    /** Whole days from the last goal day to today (0 = today, 1 = yesterday); -1 when there is none. */
    static int daysSince(String lastDone) {
        if (lastDone == null || lastDone.isEmpty()) return -1;
        try {
            Calendar a = Calendar.getInstance();
            a.setTime(new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(lastDone));
            Calendar b = Calendar.getInstance();
            b.set(Calendar.HOUR_OF_DAY, 0); b.set(Calendar.MINUTE, 0); b.set(Calendar.SECOND, 0); b.set(Calendar.MILLISECOND, 0);
            return (int) Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / 86400000.0);
        } catch (Exception e) { return -1; }
    }

    /** Called when an alarm fires: post if still useful, then schedule the next one. */
    static void fire(Context c, int which, Intent extra) {
        JSONObject cfg = cfg(c);
        int gap = daysSince(cfg.optString("lastDone"));
        if (gap == 0) { if (which != SNOOZE) schedule(c); return; } // today is done
        int run = cfg.optInt("run"), savers = cfg.optInt("savers");
        int day = Calendar.getInstance().get(Calendar.DAY_OF_YEAR);
        JSONObject m = null;
        if (which == SNOOZE && extra != null) {
            post(c, DAILY, extra.getStringExtra("t"), extra.getStringExtra("x"), extra.getStringExtra("b"));
            return;
        }
        if (which == DAILY && cfg.optBoolean("on")) {
            int missed = gap - 1;
            if (gap < 0 || gap == 1) m = pick(cfg.optJSONArray("daily"), day);
            else if (run > 0 && missed <= 2 && missed <= savers) m = pick(cfg.optJSONArray("save"), day);
            else for (int d : BACK_DAYS) if (d == gap) { m = pick(cfg.optJSONArray("back"), day / 2); break; }
            if (m == null && (gap < 0 || gap == 1)) m = fallback(cfg);
        }
        if (which == RESCUE && cfg.optBoolean("rescue") && gap == 1 && run > 0) m = pick(cfg.optJSONArray("rescueMsgs"), day);
        if (m != null) {
            String t = fill(m.optString("t"), run, savers), x = fill(m.optString("x"), run, savers);
            if (!t.isEmpty()) post(c, which == RESCUE ? RESCUE : DAILY, t, x, m.optString("b"));
        }
        schedule(c);
    }

    private static JSONObject pick(JSONArray a, int k) {
        if (a == null || a.length() == 0) return null;
        return a.optJSONObject(Math.floorMod(k, a.length()));
    }

    // settings saved by an older UI: one plain text
    private static JSONObject fallback(JSONObject cfg) {
        try { return new JSONObject().put("t", "Time to read").put("x", cfg.optString("text", "Pick up where you left off.")).put("b", ""); } catch (Exception e) { return null; }
    }

    private static String fill(String s, int run, int savers) {
        return s.replace("{streak}", String.valueOf(run)).replace("{savers}", savers == 1 ? "1 streak saver" : savers + " streak savers");
    }

    static void post(Context c, int id, String title, String text, String book) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || title == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.channel_reminders), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(c.getString(R.string.channel_reminders_desc));
            nm.createNotificationChannel(ch);
        }
        if (text == null) text = "";
        boolean hasBook = book != null && book.matches("[A-Za-z0-9_-]+");
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (hasBook) open.putExtra("vp_book", book); else open.putExtra("vp_home", true);
        PendingIntent pi = PendingIntent.getActivity(c, 100 + id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        // "Later": the same message again in an hour
        Intent later = new Intent(c, ReminderReceiver.class).putExtra("which", SNOOZE).putExtra("snooze", true)
                .putExtra("t", title).putExtra("x", text).putExtra("b", hasBook ? book : "").putExtra("id", id);
        PendingIntent li = PendingIntent.getBroadcast(c, 200 + id, later, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFFD90429)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(pi)
                .addAction(new Notification.Action.Builder(null, "Later", li).build())
                .setAutoCancel(true)
                .build();
        try { nm.notify(id, n); } catch (SecurityException ignored) {} // notifications not allowed
    }

    /** "Later" was tapped: clear the notification and post it again in an hour (unless today gets done). */
    static void snooze(Context c, Intent i) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(i.getIntExtra("id", DAILY));
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent again = new Intent(c, ReminderReceiver.class).putExtra("which", SNOOZE)
                .putExtra("t", i.getStringExtra("t")).putExtra("x", i.getStringExtra("x")).putExtra("b", i.getStringExtra("b"));
        PendingIntent p = PendingIntent.getBroadcast(c, SNOOZE, again, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 60 * 60 * 1000L, p);
    }

    private static void set(Context c, AlarmManager am, int which, long at) {
        if (am == null) return;
        // Inexact is fine for a reading nudge and needs no special permission.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(c, which));
    }
    private static void cancel(Context c, AlarmManager am, int which) { if (am != null) am.cancel(pending(c, which)); }
    private static PendingIntent pending(Context c, int which) {
        Intent i = new Intent(c, ReminderReceiver.class).putExtra("which", which);
        return PendingIntent.getBroadcast(c, which, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Next time h:m happens (today or later); if it falls in quiet hours, move it to their end. */
    static long next(int h, int m, JSONObject quiet) {
        Calendar now = Calendar.getInstance();
        Calendar t = (Calendar) now.clone();
        t.set(Calendar.HOUR_OF_DAY, h); t.set(Calendar.MINUTE, m); t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
        if (!t.after(now)) t.add(Calendar.DAY_OF_YEAR, 1);
        if (quiet != null) {
            int[] from = parse(quiet.optString("from", "09:00")), to = parse(quiet.optString("to", "17:00"));
            Set<String> days = new HashSet<>();
            JSONArray d = quiet.optJSONArray("days");
            if (d != null) for (int i = 0; i < d.length(); i++) days.add(d.optString(i));
            int fm = from[0] * 60 + from[1], tm = to[0] * 60 + to[1], x = h * 60 + m;
            boolean inside = fm <= tm ? x >= fm && x < tm : x >= fm || x < tm;
            if (inside && days.contains(DAYS[t.get(Calendar.DAY_OF_WEEK) - 1])) {
                if (fm > tm && x >= fm) t.add(Calendar.DAY_OF_YEAR, 1);
                t.set(Calendar.HOUR_OF_DAY, to[0]); t.set(Calendar.MINUTE, to[1]);
            }
        }
        return t.getTimeInMillis();
    }

    private static int[] parse(String hm) {
        try { String[] p = hm.split(":"); return new int[]{Integer.parseInt(p[0]), Integer.parseInt(p[1])}; } catch (Exception e) { return new int[]{20, 0}; }
    }
}
