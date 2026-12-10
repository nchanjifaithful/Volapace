package app.volapace;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

/**
 * Home-screen "Today's reading" widget: the next reading to do in one book, its progress, and when the
 * daily reminder comes. The UI sends it with the streak widget's data (setWidget → "today", built by
 * widgetToday() in web/src/core/today.js): "now" for today and "next" for a later day, so the widget stays
 * sensible after midnight without the app being opened. Tapping it opens that book.
 */
public class TodayWidget extends AppWidgetProvider {

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, TodayWidget.class));
        if (ids != null) for (int id : ids) update(c, m, id);
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) update(c, m, id); }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle opts) { update(c, m, id); }

    private static void update(Context c, AppWidgetManager m, int id) {
        try { m.updateAppWidget(id, views(c, m, id, true)); }
        catch (Throwable t) { // never leave "Can't load widget": draw it without the cover
            try { m.updateAppWidget(id, views(c, m, id, false)); } catch (Throwable ignored) {}
        }
    }

    private static RemoteViews views(Context c, AppWidgetManager m, int id, boolean withCover) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        Bundle opts = m.getAppWidgetOptions(id);
        int wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        int hDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        if (wDp <= 0) wDp = 250;
        if (hDp <= 0) hDp = 170;

        JSONObject t = null;
        try { t = new JSONObject(c.getSharedPreferences("widget", 0).getString("data", "{}")).optJSONObject("today"); } catch (Exception ignored) {}

        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        String book = t == null ? "" : t.optString("id", "");
        if (book.matches("[A-Za-z0-9_-]+")) open.putExtra("vp_book", book).putExtra("vp_to", t.optBoolean("paper") ? "book" : "");
        else open.putExtra("vp_home", true);
        v.setOnClickPendingIntent(R.id.t_root, PendingIntent.getActivity(c, 8, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        if (t == null) {
            v.setTextViewText(R.id.t_kicker, "Nothing to read yet");
            v.setTextViewText(R.id.t_task, "Add a book");
            v.setTextViewText(R.id.t_sub, "Open Volapace to start a plan");
            v.setProgressBar(R.id.t_bar, 100, 0, false);
            v.setTextViewText(R.id.t_when, "");
            v.setTextViewText(R.id.t_more, "");
            v.setViewVisibility(R.id.t_cover, View.GONE);
            return v;
        }

        // today's state, or (after midnight, before the app is opened again) what the next day holds
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Calendar.getInstance().getTime());
        boolean fresh = today.equals(t.optString("date"));
        JSONObject s = fresh ? t.optJSONObject("now") : t.optJSONObject("next");
        if (s == null) s = t.optJSONObject("now");
        if (s == null) s = new JSONObject();
        v.setTextViewText(R.id.t_kicker, s.optString("k"));
        v.setTextViewText(R.id.t_task, s.optString("t"));
        v.setTextViewText(R.id.t_sub, s.optString("s"));
        int goal = s.optInt("goal"), read = s.optInt("read");
        v.setProgressBar(R.id.t_bar, 100, goal > 0 ? Math.min(100, Math.round(read * 100f / goal)) : 0, false);
        String remind = t.optString("remind");
        v.setTextViewText(R.id.t_when, remind.isEmpty() ? "Reminders off" : "Reminder at " + remind);
        int more = fresh ? t.optInt("more") : 0;
        v.setTextViewText(R.id.t_more, more > 0 ? "+" + more + (more == 1 ? " book" : " books") : "");

        // the cover, in the top-right corner: as tall as the space above the bar allows, never over the text
        float rowH = hDp - 28 - 15 - 8 - 16;            // padding, bar, gap and the bottom line
        float room = wDp - 28 - 150 - 10;                // the text keeps at least 150 dp
        float h = Math.min(Math.min(rowH - 3, room * 1.5f), 120);
        Bitmap cover = null;
        if (withCover && h >= 40) {
            try {
                JSONArray one = new JSONArray().put(new JSONObject().put("id", book).put("title", t.optString("title")).put("paper", t.optBoolean("paper")));
                cover = StreakWidget.coverStack(c, one, h, 1, 1);
            } catch (Throwable ignored) {}
        }
        if (cover != null) { v.setImageViewBitmap(R.id.t_cover, cover); v.setViewVisibility(R.id.t_cover, View.VISIBLE); }
        else v.setViewVisibility(R.id.t_cover, View.GONE);
        return v;
    }
}
