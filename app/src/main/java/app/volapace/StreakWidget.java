package app.volapace;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import java.io.File;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Home-screen streak widget. The UI sends the days the daily goal was met (setWidget); the widget
 * works the streak out against the phone's own date, so it stays right after midnight without the
 * app being opened. Updates every 30 minutes and whenever the UI sends new data.
 */
public class StreakWidget extends AppWidgetProvider {
    private static final String PREFS = "widget";
    private static final int[] DOTS = {R.id.w_d0, R.id.w_d1, R.id.w_d2, R.id.w_d3, R.id.w_d4, R.id.w_d5, R.id.w_d6};
    private static final String[] LETTERS = {"S", "M", "T", "W", "T", "F", "S"};
    private static final int[] LABELS = {R.id.w_l0, R.id.w_l1, R.id.w_l2, R.id.w_l3, R.id.w_l4, R.id.w_l5, R.id.w_l6};

    static void save(Context c, String json) {
        c.getSharedPreferences(PREFS, 0).edit().putString("data", json).apply();
        refreshAll(c);
    }

    /** Redraw every Volapace widget (new data, or a cover that just finished rendering). */
    static void refreshAll(Context c) {
        try { refresh(c); } catch (Throwable ignored) {}
        try { TodayWidget.refresh(c); } catch (Throwable ignored) {}
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, StreakWidget.class));
        if (ids != null && ids.length > 0) for (int id : ids) update(c, m, id);
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) update(c, m, id);
    }

    // a widget that can't be drawn must never take the home screen's "Can't load widget" with it
    private static void update(Context c, AppWidgetManager m, int id) {
        try { m.updateAppWidget(id, views(c, m, id, true)); }
        catch (Throwable t) { try { m.updateAppWidget(id, views(c, m, id, false)); } catch (Throwable ignored) {} } // without the covers
    }

    // resizing the widget redraws it for its new size (layout and cover size)
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle opts) {
        update(c, m, id);
    }

    /**
     * Up to three book covers (the page-1 thumbnails the library caches), overlapping from left to right
     * with the first book on top. Each has rounded corners and a thin ring in the widget's red so the
     * overlaps read cleanly. Books without a cover (paper books) get a light card with their initial.
     * When more books are being read than are shown, the last cover gets a small "+N" pill at its foot.
     */
    static Bitmap coverStack(Context c, JSONArray covers, float heightDp, int max, int total) {
        if (covers == null || covers.length() == 0 || heightDp < 8) return null;
        int n = Math.min(max, covers.length());
        float dp = c.getResources().getDisplayMetrics().density;
        int ch = Math.round(heightDp * dp), cw = Math.round(ch * 2f / 3f), step = Math.round(cw * 0.6f), ring = Math.max(2, Math.round(1.5f * dp));
        float r = Math.max(4, heightDp * 0.08f) * dp;
        Bitmap out = Bitmap.createBitmap(cw + step * (n - 1) + ring * 2, ch + ring * 2, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(out);
        Paint ringP = new Paint(Paint.ANTI_ALIAS_FLAG); ringP.setColor(0xFFD90429);
        for (int i = n - 1; i >= 0; i--) {
            JSONObject o = covers.optJSONObject(i);
            if (o == null) continue;
            float x = ring + step * i, y = ring;
            RectF box = new RectF(x, y, x + cw, y + ch);
            cv.drawRoundRect(new RectF(box.left - ring, box.top - ring, box.right + ring, box.bottom + ring), r + ring, r + ring, ringP);
            String id = o.optString("id", "");
            Bitmap b = null;
            if (!o.optBoolean("paper") && id.matches("[A-Za-z0-9_-]+")) {
                File f = new File(new File(c.getCacheDir(), "covers"), id + ".jpg");
                if (f.exists()) { try { b = BitmapFactory.decodeFile(f.getAbsolutePath()); } catch (Throwable ignored) {} }
            }
            if (b != null) {
                BitmapShader sh = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                float s = Math.max(cw / (float) b.getWidth(), ch / (float) b.getHeight());
                Matrix m = new Matrix(); m.setScale(s, s); m.postTranslate(x + (cw - b.getWidth() * s) / 2f, y); // top of the page
                sh.setLocalMatrix(m);
                Paint ip = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG); ip.setShader(sh);
                cv.drawRoundRect(box, r, r, ip);
            } else {
                Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG); bg.setColor(0xFFFFF1F2);
                cv.drawRoundRect(box, r, r, bg);
                String t = o.optString("title", "").trim();
                Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG); tp.setColor(0xFFD90429); tp.setTextSize(cw * 0.5f); tp.setTextAlign(Paint.Align.CENTER);
                tp.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
                if (!t.isEmpty()) cv.drawText(t.substring(0, 1).toUpperCase(Locale.ROOT), box.centerX(), box.centerY() - (tp.descent() + tp.ascent()) / 2f, tp);
            }
        }
        int more = total - n;
        if (more > 0) {
            // the pill sits at the bottom-right of the last (rightmost, fully visible edge) cover
            String label = "+" + more;
            float ph = Math.max(12 * dp, Math.min(20 * dp, ch * 0.2f)), inset = Math.max(2 * dp, ch * 0.04f);
            Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG); tp.setColor(0xFFFFFFFF); tp.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            tp.setTextSize(ph * 0.62f); tp.setTextAlign(Paint.Align.CENTER);
            float pw = Math.max(ph, tp.measureText(label) + ph * 0.7f), maxW = cw - inset * 2;
            if (pw > maxW) { tp.setTextSize(tp.getTextSize() * maxW / pw); pw = maxW; }
            float right = ring + step * (n - 1) + cw - inset, bottom = ring + ch - inset;
            RectF pill = new RectF(right - pw, bottom - ph, right, bottom);
            Paint pp = new Paint(Paint.ANTI_ALIAS_FLAG); pp.setColor(0xE6141414);
            cv.drawRoundRect(pill, ph / 2f, ph / 2f, pp);
            cv.drawText(label, pill.centerX(), pill.centerY() - (tp.descent() + tp.ascent()) / 2f, tp);
        }
        return out;
    }

    // width of a stack of n covers per dp of height (each cover is 2:3, the next one starts 60% of a cover along)
    private static float stackW(int n) { return (2f / 3f) * (1 + 0.6f * (n - 1)); }

    private static String iso(Calendar d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime()); }

    /**
     * The widget at its current size: a compact layout when it's short, and the covers drawn as large as the
     * space beside the streak allows (never over the text, which keeps at least TEXT_W dp).
     */
    private static RemoteViews views(Context c, AppWidgetManager m, int id, boolean withCovers) {
        Bundle opts = m.getAppWidgetOptions(id);
        int wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;  // portrait width
        int hDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0; // portrait height
        if (wDp <= 0) wDp = 160;
        if (hDp <= 0) hDp = 170;
        boolean small = hDp < 150;
        RemoteViews v = new RemoteViews(c.getPackageName(), small ? R.layout.widget_streak_small : R.layout.widget_streak);
        Set<String> done = new HashSet<>(), saved = new HashSet<>();
        String book = "";
        JSONArray covers = null;
        int total = 0;
        try {
            JSONObject o = new JSONObject(c.getSharedPreferences(PREFS, 0).getString("data", "{}"));
            JSONArray a = o.optJSONArray("days");
            if (a != null) for (int i = 0; i < a.length(); i++) done.add(a.optString(i));
            JSONArray fz = o.optJSONArray("frozen"); // days kept by a streak saver: they bridge the streak without counting
            if (fz != null) for (int i = 0; i < fz.length(); i++) saved.add(fz.optString(i));
            book = o.optString("book", "");
            covers = o.optJSONArray("covers");
            total = o.optInt("total", covers == null ? 0 : covers.length());
        } catch (Exception ignored) {}

        Calendar d = Calendar.getInstance();
        String today = iso(d);
        boolean todayDone = done.contains(today);
        Calendar k = Calendar.getInstance();
        if (!todayDone) k.add(Calendar.DATE, -1);
        int streak = 0;
        for (int n = 0; n < 5000; n++) {
            String day = iso(k);
            if (done.contains(day)) streak++; else if (!saved.contains(day)) break;
            k.add(Calendar.DATE, -1);
        }

        v.setTextViewText(R.id.w_streak, String.valueOf(streak));
        if (!small) v.setTextViewText(R.id.w_status, todayDone ? "Today done" : streak > 0 ? "Read today to keep it" : (book.isEmpty() ? "Start a streak today" : book));

        Calendar w = Calendar.getInstance();
        w.add(Calendar.DATE, -6);
        for (int i = 0; i < 7; i++) {
            boolean on = done.contains(iso(w)), kept = !on && saved.contains(iso(w));
            v.setImageViewResource(DOTS[i], on ? R.drawable.widget_dot_on : kept ? R.drawable.widget_dot_saved : (i == 6 ? R.drawable.widget_dot_today : R.drawable.widget_dot_off));
            if (!small) v.setTextViewText(LABELS[i], LETTERS[w.get(Calendar.DAY_OF_WEEK) - 1]);
            w.add(Calendar.DATE, 1);
        }

        // Covers go where they come out biggest without touching the text: beside the streak (a column on the
        // right, as tall as the top row) when the widget is wide enough, else in the empty corner beside the name.
        int all = covers == null || !withCovers ? 0 : Math.min(3, covers.length());
        float rowH = small ? hDp - 24 - 8 - 12 : hDp - 28 - 10 - 14 - 3 - 13;
        float textW = small ? 92 : 118, room = wDp - (small ? 24 : 28) - textW - (small ? 8 : 10) - 4;
        float sideH = all > 0 ? Math.min(Math.min(rowH - 3, room / stackW(all)), 150) : 0; // 3: the ring around the covers
        // the corner: below the name row is the streak number (and the status line), which keep their height
        float topH = Math.min(rowH - (small ? 32 : 40) - (small ? 0 : 16) - 6, 48);
        float topRoom = wDp - (small ? 24 : 28) - (small ? 84 : 92) - 6 - 3;
        int topN = 0; float topCH = 0;
        for (int k2 = all; k2 >= 1; k2--) {
            float h = Math.min(topH, topRoom / stackW(k2));
            if (h >= 32 || (k2 == 1 && h >= 24)) { topN = k2; topCH = h; break; }
        }
        boolean side = all > 0 && sideH >= 26 && (sideH >= 50 || sideH >= topCH);
        Bitmap stack = null;
        try {
            if (side) stack = coverStack(c, covers, sideH, all, total);
            else if (topN > 0) stack = coverStack(c, covers, topCH, topN, total);
        } catch (Throwable ignored) {}
        int shown = stack == null ? 0 : side ? R.id.w_covers : R.id.w_covers_top;
        for (int vid : new int[] { R.id.w_covers, R.id.w_covers_top }) {
            if (vid == shown) { v.setImageViewBitmap(vid, stack); v.setViewVisibility(vid, View.VISIBLE); }
            else v.setViewVisibility(vid, View.GONE);
        }

        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("vp_home", true);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }
}
