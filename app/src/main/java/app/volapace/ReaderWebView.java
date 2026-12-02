package app.volapace;

import android.content.Context;
import android.graphics.Rect;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.webkit.WebView;

/**
 * A WebView that hides Android's own text-selection menu while the reader is open. The selection
 * handles stay native; the reader draws its own bar (Highlight, Copy, Note, Select all, Share,
 * Read aloud) above the selection, so there's one menu in the app's style instead of two.
 */
final class ReaderWebView extends WebView {
    volatile boolean selectionTools;

    ReaderWebView(Context c) { super(c); }

    @Override public ActionMode startActionMode(ActionMode.Callback cb, int type) {
        return super.startActionMode(selectionTools ? wrap(cb) : cb, type);
    }
    @Override public ActionMode startActionMode(ActionMode.Callback cb) {
        return super.startActionMode(selectionTools ? wrap(cb) : cb);
    }

    // Keep the selection mode (and its handles) but with an empty menu, so no toolbar is drawn
    private ActionMode.Callback wrap(ActionMode.Callback cb) {
        return new ActionMode.Callback2() {
            @Override public boolean onCreateActionMode(ActionMode mode, Menu menu) {
                boolean r = cb.onCreateActionMode(mode, menu);
                menu.clear();
                return r;
            }
            @Override public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
                boolean r = cb.onPrepareActionMode(mode, menu);
                menu.clear();
                return r;
            }
            @Override public boolean onActionItemClicked(ActionMode mode, MenuItem item) { return cb.onActionItemClicked(mode, item); }
            @Override public void onDestroyActionMode(ActionMode mode) { cb.onDestroyActionMode(mode); }
            @Override public void onGetContentRect(ActionMode mode, View view, Rect outRect) {
                if (cb instanceof ActionMode.Callback2) ((ActionMode.Callback2) cb).onGetContentRect(mode, view, outRect);
                else super.onGetContentRect(mode, view, outRect);
            }
        };
    }
}
