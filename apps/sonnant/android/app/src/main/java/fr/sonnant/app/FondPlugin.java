package fr.sonnant.app;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Peint le fond de la fenêtre : une couleur derrière la barre d'état, une autre derrière la barre de navigation.
 * Avec une WebView ancienne, la page s'arrête entre les deux barres et ne peut pas les colorer elle-même.
 */
@CapacitorPlugin(name = "Fond")
public class FondPlugin extends Plugin {

    @PluginMethod
    public void peindre(PluginCall call) {
        final int haut;
        final int bas;
        try {
            haut = Color.parseColor(call.getString("haut"));
            bas = Color.parseColor(call.getString("bas"));
        } catch (IllegalArgumentException | NullPointerException e) {
            call.reject("Couleur illisible");
            return;
        }
        getActivity()
            .runOnUiThread(() -> {
                getActivity().getWindow().getDecorView().setBackground(new DeuxTons(haut, bas));
                call.resolve();
            });
    }

    private static class DeuxTons extends Drawable {

        private final Paint haut = new Paint();
        private final Paint bas = new Paint();

        DeuxTons(int haut, int bas) {
            this.haut.setColor(haut);
            this.bas.setColor(bas);
        }

        @Override
        public void draw(Canvas canvas) {
            android.graphics.Rect r = getBounds();
            canvas.drawRect(r.left, r.top, r.right, r.exactCenterY(), haut);
            canvas.drawRect(r.left, r.exactCenterY(), r.right, r.bottom, bas);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter filtre) {}

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }
}
