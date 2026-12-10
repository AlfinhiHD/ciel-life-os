param(
  [string]$MorningStage = "D:\PERSONAL PROJECT\ciel\design\assets\ciel-stage-morning.png",
  [string]$CutoutPath   = "D:\PERSONAL PROJECT\ciel\design\assets\ciel-cutout.png",
  [string]$BgOut        = "D:\PERSONAL PROJECT\ciel\design\assets\bg-daylight-room.png",
  [string]$DaylightOut  = "D:\PERSONAL PROJECT\ciel\design\assets\ciel-stage-daylight.png"
)

Add-Type -AssemblyName System.Drawing

$csharp = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class AnimeDaylightBuilder
{
    private static byte Clamp(double v)
    {
        if (v < 0) return 0;
        if (v > 255) return 255;
        return (byte)Math.Round(v);
    }

    private static void BoxBlur(byte[] src, byte[] dst, int w, int h, int radius)
    {
        byte[] tmp = new byte[src.Length];
        int win = radius * 2 + 1;

        // Horizontal pass
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int sb = 0, sg = 0, sr = 0;
                for (int kx = -radius; kx <= radius; kx++)
                {
                    int sx = Math.Max(0, Math.Min(w - 1, x + kx));
                    int p = (y * w + sx) * 4;
                    sb += src[p]; sg += src[p + 1]; sr += src[p + 2];
                }
                int dp = (y * w + x) * 4;
                tmp[dp] = (byte)(sb / win);
                tmp[dp + 1] = (byte)(sg / win);
                tmp[dp + 2] = (byte)(sr / win);
                tmp[dp + 3] = 255;
            }
        }
        // Vertical pass
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int sb = 0, sg = 0, sr = 0;
                for (int ky = -radius; ky <= radius; ky++)
                {
                    int sy = Math.Max(0, Math.Min(h - 1, y + ky));
                    int p = (sy * w + x) * 4;
                    sb += tmp[p]; sg += tmp[p + 1]; sr += tmp[p + 2];
                }
                int dp = (y * w + x) * 4;
                dst[dp] = (byte)(sb / win);
                dst[dp + 1] = (byte)(sg / win);
                dst[dp + 2] = (byte)(sr / win);
                dst[dp + 3] = 255;
            }
        }
    }

    public static void Build(string morningPath, string cutoutPath, string bgOut, string compOut)
    {
        using (Bitmap mBmp = new Bitmap(morningPath))
        {
            int w = mBmp.Width;
            int h = mBmp.Height;

            BitmapData mData = mBmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            int bytes = w * h * 4;
            byte[] raw = new byte[bytes];
            Marshal.Copy(mData.Scan0, raw, 0, bytes);
            mBmp.UnlockBits(mData);

            byte[] work = new byte[bytes];
            Array.Copy(raw, work, bytes);

            // 1. Cleanly inpaint Morning Ciel silhouette region using smooth scanline room wall/desk gradient
            //    while keeping 100% of left window/plant and right shelves/ivy/lamp intact!
            for (int y = 0; y < h; y++)
            {
                double fy = (double)y / h;
                int xL, xR;
                if (fy < 0.04) { continue; }
                else if (fy < 0.39)
                {
                    xL = (int)(w * 0.25);
                    xR = (int)(w * 0.745);
                }
                else if (fy < 0.46)
                {
                    double u = (fy - 0.39) / 0.07;
                    xL = (int)(w * (0.25 * (1.0 - u) + 0.185 * u));
                    xR = (int)(w * (0.745 * (1.0 - u) + 0.805 * u));
                }
                else if (fy < 0.70)
                {
                    xL = (int)(w * 0.185);
                    xR = (int)(w * 0.805);
                }
                else
                {
                    xL = (int)(w * 0.215);
                    xR = (int)(w * 0.795);
                }

                // Sample 5px median-like avg at xL and xR across +/-4 scanlines to avoid horizontal striping
                double lb = 0, lg = 0, lr = 0;
                double rb = 0, rg = 0, rr = 0;
                int cnt = 0;
                for (int dy = -5; dy <= 5; dy++)
                {
                    int sy = Math.Max(0, Math.Min(h - 1, y + dy));
                    int pl = (sy * w + Math.Max(0, xL - 4)) * 4;
                    int pr = (sy * w + Math.Min(w - 1, xR + 4)) * 4;
                    lb += raw[pl]; lg += raw[pl + 1]; lr += raw[pl + 2];
                    rb += raw[pr]; rg += raw[pr + 1]; rr += raw[pr + 2];
                    cnt++;
                }
                lb /= cnt; lg /= cnt; lr /= cnt;
                rb /= cnt; rg /= cnt; rr /= cnt;

                int blendEdge = 18;
                for (int x = xL; x <= xR; x++)
                {
                    double t = (double)(x - xL) / Math.Max(1, xR - xL);
                    double fillB = lb * (1.0 - t) + rb * t;
                    double fillG = lg * (1.0 - t) + rg * t;
                    double fillR = lr * (1.0 - t) + rr * t;

                    double alpha = 1.0;
                    if (x - xL < blendEdge) alpha = (double)(x - xL) / blendEdge;
                    else if (xR - x < blendEdge) alpha = (double)(xR - x) / blendEdge;

                    int p = (y * w + x) * 4;
                    work[p]     = Clamp(work[p]     * (1.0 - alpha) + fillB * alpha);
                    work[p + 1] = Clamp(work[p + 1] * (1.0 - alpha) + fillG * alpha);
                    work[p + 2] = Clamp(work[p + 2] * (1.0 - alpha) + fillR * alpha);
                    work[p + 3] = 255;
                }
            }

            // 2. Crisp Midday Sky Grade: cool-airy daylight balance + brighter azure sky through left window
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int p = (y * w + x) * 4;
                    double b = work[p];
                    double g = work[p + 1];
                    double r = work[p + 2];

                    // Subtle cool midday atmosphere shift (distinct from warm golden morning & sunset)
                    r = r * 0.945;
                    g = g * 0.995;
                    b = Math.Min(255.0, b * 1.07 + 6.0);

                    // Outside window sky enhancement on top-left pane pixels
                    if (x < (int)(w * 0.16) && y < (int)(h * 0.62))
                    {
                        double lum = (r + g + b) / 3.0;
                        if (lum > 185.0)
                        {
                            double boost = (lum - 185.0) / 70.0;
                            r = r - 28.0 * boost;
                            g = g + 4.0 * boost;
                            b = Math.Min(255.0, b + 24.0 * boost);
                        }
                    }

                    work[p] = Clamp(b);
                    work[p + 1] = Clamp(g);
                    work[p + 2] = Clamp(r);
                    work[p + 3] = 255;
                }
            }

            // 3. Soft depth-of-field background pass so foreground Ciel pops cleanly
            byte[] blurred = new byte[bytes];
            BoxBlur(work, blurred, w, h, 3);

            using (Bitmap bgBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb))
            {
                BitmapData bData = bgBmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                Marshal.Copy(blurred, 0, bData.Scan0, bytes);
                bgBmp.UnlockBits(bData);
                bgBmp.Save(bgOut, ImageFormat.Png);

                // 4. Composite sharp transparent Ciel cutout over real hand-painted midday anime room
                using (Bitmap cutBmp = new Bitmap(cutoutPath))
                using (Bitmap comp = new Bitmap(w, h, PixelFormat.Format32bppArgb))
                using (Graphics g = Graphics.FromImage(comp))
                {
                    g.SmoothingMode = SmoothingMode.HighQuality;
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.CompositingQuality = CompositingQuality.HighQuality;

                    g.DrawImage(bgBmp, 0, 0, w, h);

                    // Subtle airy midday light bloom behind Ciel shoulders & hair
                    using (GraphicsPath gp = new GraphicsPath())
                    {
                        gp.AddEllipse(120, 60, 620, 960);
                        using (PathGradientBrush pgb = new PathGradientBrush(gp))
                        {
                            pgb.CenterColor = Color.FromArgb(65, 240, 248, 255);
                            pgb.SurroundColors = new Color[] { Color.FromArgb(0, 240, 248, 255) };
                            g.FillEllipse(pgb, 120, 60, 620, 960);
                        }
                    }

                    g.DrawImage(cutBmp, 0, 18, w, h - 18);
                    comp.Save(compOut, ImageFormat.Png);
                }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing
[AnimeDaylightBuilder]::Build($MorningStage, $CutoutPath, $BgOut, $DaylightOut)
Write-Host "Built anime daylight backdrop & stage: $DaylightOut"
