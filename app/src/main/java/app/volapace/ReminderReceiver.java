package app.volapace;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** An alarm went off (post the reminder if still useful, schedule the next), or "Later" was tapped. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (i.getBooleanExtra("snooze", false)) { Reminders.snooze(c, i); return; }
        Reminders.fire(c, i.getIntExtra("which", Reminders.DAILY), i);
    }
}
