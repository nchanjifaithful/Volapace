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
        refresh(c);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, StreakWidget.class));
        if (ids != null && ids.length > 0) for (int id : ids) m.updateAppWidget(id, views(c));
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    /**
     * Up to three book covers (the page-1 thumbnails the library caches), overlapping from left to right
     * with the first book on top. Each has rounded corners and a thin ring in the widget's red so the
     * overlaps read cleanly. Books without a cover (paper books) get a light card with their initial.
     */
    static Bitmap coverStack(Context c, JSONArray covers) {
        if (covers == null || covers.length() == 0) return null;
        int n = Math.min(3, covers.length());
        float dp = c.getResources().getDisplayMetrics().density;
        int ch = Math.round(40 * dp), cw = Math.round(ch * 2f / 3f), step = Math.round(cw * 0.6f), ring = Math.max(2, Math.round(1.5f * dp));
        float r = 4 * dp;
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
                if (f.exists()) b = BitmapFactory.decodeFile(f.getAbsolutePath());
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
        return out;
    }

    private static String iso(Calendar d) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime()); }

    private static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_streak);
        Set<String> done = new HashSet<>();
        String book = "";
        JSONArray covers = null;
        try {
            JSONObject o = new JSONObject(c.getSharedPreferences(PREFS, 0).getString("data", "{}"));
            JSONArray a = o.optJSONArray("days");
            if (a != null) for (int i = 0; i < a.length(); i++) done.add(a.optString(i));
            book = o.optString("book", "");
            covers = o.optJSONArray("covers");
        } catch (Exception ignored) {}

        Calendar d = Calendar.getInstance();
        String today = iso(d);
        boolean todayDone = done.contains(today);
        Calendar k = Calendar.getInstance();
        if (!todayDone) k.add(Calendar.DATE, -1);
        int streak = 0;
        while (done.contains(iso(k)) && streak < 5000) { streak++; k.add(Calendar.DATE, -1); }

        v.setTextViewText(R.id.w_streak, String.valueOf(streak));
        v.setTextViewText(R.id.w_status, todayDone ? "Today done" : streak > 0 ? "Read today to keep it" : (book.isEmpty() ? "Start a streak today" : book));

        Calendar w = Calendar.getInstance();
        w.add(Calendar.DATE, -6);
        for (int i = 0; i < 7; i++) {
            boolean on = done.contains(iso(w));
            v.setImageViewResource(DOTS[i], on ? R.drawable.widget_dot_on : (i == 6 ? R.drawable.widget_dot_today : R.drawable.widget_dot_off));
            v.setTextViewText(LABELS[i], LETTERS[w.get(Calendar.DAY_OF_WEEK) - 1]);
            w.add(Calendar.DATE, 1);
        }

        Bitmap stack = null;
        try { stack = coverStack(c, covers); } catch (Throwable ignored) {}
        if (stack != null) { v.setImageViewBitmap(R.id.w_covers, stack); v.setViewVisibility(R.id.w_covers, View.VISIBLE); }
        else v.setViewVisibility(R.id.w_covers, View.GONE);

        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("vp_home", true);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }
}
