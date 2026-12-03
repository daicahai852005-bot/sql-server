using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using QRCoder;

namespace HienCoffee.Staff
{
    public partial class QrCardForm : Form
    {
        private string tableCode;
        private Bitmap qrImage;
        private bool live;

        public QrCardForm()
        {
            InitializeComponent();
        }

        internal QrCardForm(string tableCode, string payload, DateTime expiresAt, bool live = false) : this()
        {
            this.tableCode = tableCode;
            this.live = live;
            if (live)
            {
                Text = "Thẻ đặt món — Hiên Cà Phê";
                description.Text = "Khách quét mã bằng điện thoại để mở trang đặt món của bàn.";
                qrPicture.AccessibleName = "Mã QR đặt món";
                payloadLabel.Text = "Liên kết đặt món";
                payloadInput.AccessibleName = "Liên kết đặt món";
            }
            heading.Text = "Mã QR bàn " + tableCode;
            tableLabel.Text = "Bàn " + tableCode;
            expiryLabel.Text = "Hết hạn " + expiresAt.ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese);
            payloadInput.Text = payload;

            using (var generator = new QRCodeGenerator())
            using (var data = generator.CreateQrCode(payload, QRCodeGenerator.ECCLevel.M))
            using (var renderer = new QRCode(data))
            {
                qrImage = renderer.GetGraphic(8);
            }
            qrPicture.Image = qrImage;
        }

        private void copyButton_Click(object sender, EventArgs e)
        {
            try
            {
                Clipboard.SetText(payloadInput.Text);
                feedback.Text = live ? "Đã sao chép liên kết đặt món." : "Đã sao chép nội dung QR mẫu.";
            }
            catch (ExternalException)
            {
                payloadInput.Focus();
                payloadInput.SelectAll();
                feedback.Text = "Đã chọn nội dung. Nhấn Ctrl+C để sao chép.";
            }
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            using (var dialog = new SaveFileDialog
            {
                Filter = "Ảnh PNG (*.png)|*.png",
                DefaultExt = "png",
                FileName = "hien-ca-phe-" + (live ? "" : "mau-") + tableCode + ".png"
            })
            {
                if (dialog.ShowDialog(this) != DialogResult.OK)
                {
                    return;
                }

                try
                {
                    using (Stream output = dialog.OpenFile())
                    {
                        qrImage.Save(output, ImageFormat.Png);
                    }
                    feedback.Text = "Đã lưu ảnh QR.";
                }
                catch (IOException)
                {
                    feedback.Text = "Chưa lưu được ảnh. Hãy thử chọn thư mục khác.";
                }
                catch (UnauthorizedAccessException)
                {
                    feedback.Text = "Thư mục đã chọn không cho phép lưu ảnh.";
                }
                catch (ExternalException)
                {
                    feedback.Text = "Chưa ghi được ảnh PNG. Hãy thử lại.";
                }
            }
        }

        private void printButton_Click(object sender, EventArgs e)
        {
            using (var document = new PrintDocument())
            {
                if (!document.PrinterSettings.IsValid)
                {
                    feedback.Text = "Chọn máy in mặc định trong Windows để mở bản in.";
                    return;
                }

                document.DocumentName = (live ? "Thẻ QR — " : "Thẻ QR mẫu — ") + tableCode;
                document.PrintPage += document_PrintPage;
                using (var preview = new PrintPreviewDialog())
                {
                    preview.Document = document;
                    preview.Width = 780;
                    preview.Height = 620;
                    try
                    {
                        preview.ShowDialog(this);
                    }
                    catch (InvalidPrinterException)
                    {
                        feedback.Text = "Máy in mặc định không khả dụng.";
                    }
                }
            }
        }

        private void document_PrintPage(object sender, PrintPageEventArgs e)
        {
            DrawPrintCard(e.Graphics, e.MarginBounds);
            e.HasMorePages = false;
        }

        internal void DrawPrintCard(Graphics graphics, Rectangle bounds)
        {
            float scale = Math.Min(1F, Math.Min(bounds.Width / 320F, bounds.Height / 355F));
            float left = bounds.Left + (bounds.Width - 320F * scale) / 2F;
            GraphicsState state = graphics.Save();
            try
            {
                graphics.TranslateTransform(left, bounds.Top);
                graphics.ScaleTransform(scale, scale);
                using (var centered = new StringFormat { Alignment = StringAlignment.Center })
                using (var brand = new Font("Georgia", 18F, FontStyle.Bold))
                using (var text = new Font("Segoe UI", 10F))
                {
                    graphics.DrawRectangle(Pens.Black, 0, 0, 320, 355);
                    graphics.DrawString("Hiên Cà Phê", brand, Brushes.Black, 160F, 18F, centered);
                    graphics.DrawString(tableLabel.Text, text, Brushes.Black, 160F, 55F, centered);
                    graphics.InterpolationMode = InterpolationMode.NearestNeighbor;
                    graphics.DrawImage(qrImage, new Rectangle(54, 79, 212, 212));
                    graphics.DrawString(expiryLabel.Text, text, Brushes.Black, 160F, 303F, centered);
                    graphics.DrawString(live ? "Quét mã để đặt món" : "Mã mẫu · Dùng để xem trước", text, Brushes.Black, 160F, 327F, centered);
                }
            }
            finally
            {
                graphics.Restore(state);
            }
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing)
            {
                qrPicture.Image = null;
                qrImage?.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
