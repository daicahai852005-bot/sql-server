using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public sealed class CoverImagePanel : Panel
    {
        public CoverImagePanel()
        {
            DoubleBuffered = true;
            ResizeRedraw = true;
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            Image image = BackgroundImage;
            if (image == null || ClientSize.Width == 0 || ClientSize.Height == 0)
            {
                base.OnPaintBackground(e);
                return;
            }

            float scale = Math.Max((float)ClientSize.Width / image.Width, (float)ClientSize.Height / image.Height);
            float width = image.Width * scale;
            float height = image.Height * scale;
            var imageBounds = new RectangleF(
                (ClientSize.Width - width) * 0.56f,
                (ClientSize.Height - height) / 2,
                width,
                height);

            GraphicsState graphicsState = e.Graphics.Save();
            e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            e.Graphics.DrawImage(image, imageBounds);
            e.Graphics.Restore(graphicsState);
        }
    }
}
