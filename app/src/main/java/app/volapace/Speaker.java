package app.volapace;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.widget.Toast;

import java.util.Locale;

/**
 * Read aloud: the phone's own text-to-speech engine (works offline with the engine's on-device voices).
 * Created on first use. Long text is split into chunks the engine accepts; the UI is told when speech
 * ends (window.__vpSpeech(false)) so it can hide its "Reading aloud" bar.
 */
final class Speaker implements TextToSpeech.OnInitListener {
    private final MainActivity act;
    private TextToSpeech tts;
    private boolean ready;
    private String pending;
    private int seq;              // id of the current reading; older utterances finishing are ignored
    private String lastId = "";

    Speaker(MainActivity a) { act = a; }

    synchronized void speak(String text) {
        if (text == null || text.trim().isEmpty()) return;
        if (tts == null) {
            pending = text;
            act.runOnUiThread(() -> { synchronized (this) { if (tts == null) tts = new TextToSpeech(act, this); } });
            return;
        }
        if (!ready) { pending = text; return; }
        say(text);
    }

    private void say(String text) {
        seq++;
        int max = Math.max(200, TextToSpeech.getMaxSpeechInputLength() - 1);
        String rest = text.trim();
        int part = 0;
        while (!rest.isEmpty()) {
            int cut = rest.length() <= max ? rest.length() : Math.max(rest.lastIndexOf(". ", max), rest.lastIndexOf(' ', max));
            if (cut <= 0) cut = Math.min(max, rest.length());
            String chunk = rest.substring(0, cut).trim();
            rest = rest.substring(cut).trim();
            lastId = seq + ":" + (part++);
            tts.speak(chunk, part == 1 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, lastId);
        }
    }

    @Override public synchronized void onInit(int status) {
        ready = status == TextToSpeech.SUCCESS;
        if (!ready) {
            act.runOnUiThread(() -> Toast.makeText(act, "Read aloud isn’t available on this phone", Toast.LENGTH_LONG).show());
            act.js("window.__vpSpeech && __vpSpeech(false)");
            pending = null;
            return;
        }
        try { int r = tts.setLanguage(Locale.getDefault()); if (r < 0) tts.setLanguage(Locale.US); } catch (Exception ignored) {}
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { if (id.equals(lastId)) act.js("window.__vpSpeech && __vpSpeech(false)"); }
            @Override public void onError(String id) { if (id.equals(lastId)) act.js("window.__vpSpeech && __vpSpeech(false)"); }
            @Override public void onStop(String id, boolean interrupted) {}
        });
        if (pending != null) { say(pending); pending = null; }
    }

    synchronized void stop() { pending = null; lastId = ""; if (tts != null && ready) tts.stop(); }

    synchronized void shutdown() { if (tts != null) tts.shutdown(); tts = null; ready = false; }
}
