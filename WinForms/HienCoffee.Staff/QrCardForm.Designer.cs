using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class QrCardForm
    {
        private TableLayoutPanel layout;
        private Label heading;
        private Label description;
        private TableLayoutPanel card;
        private Label brand;
        private Label tableLabel;
        private PictureBox qrPicture;
        private Label expiryLabel;
        private Label payloadLabel;
        private TextBox payloadInput;
        private Label feedback;
        private FlowLayoutPanel footer;
        private Button copyButton;
        private Button saveButton;
        private Button printButton;
        private Button closeButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.heading = new Label();
            this.description = new Label();
            this.card = new TableLayoutPanel();
            this.brand = new Label();
            this.tableLabel = new Label();
            this.qrPicture = new PictureBox();
            this.expiryLabel = new Label();
            this.payloadLabel = new Label();
            this.payloadInput = new TextBox();
            this.feedback = new Label();
            this.footer = new FlowLayoutPanel();
            this.copyButton = new StaffButton();
            this.saveButton = new StaffButton();
            this.printButton = new StaffButton();
            this.closeButton = new StaffButton();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.card.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.qrPicture).BeginInit();
            this.footer.SuspendLayout();

            this.layout.Dock = DockStyle.Fill;
            this.layout.Padding = new Padding(20, 12, 20, 11);
            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.heading, 0, 0);
            this.layout.Controls.Add(this.description, 0, 1);
            this.layout.Controls.Add(this.card, 0, 2);
            this.layout.Controls.Add(this.payloadLabel, 0, 3);
            this.layout.Controls.Add(this.payloadInput, 0, 4);
            this.layout.Controls.Add(this.feedback, 0, 5);
            this.layout.Controls.Add(this.footer, 0, 6);
            this.layout.Name = "layout";
            this.layout.RowCount = 7;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 43F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 25F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 46F));

            this.heading.Dock = DockStyle.Fill;
            this.heading.Font = new Font("Georgia", 20F, FontStyle.Bold);
            this.heading.Margin = new Padding(0);
            this.heading.Name = "heading";
            this.heading.Text = "Mã QR bàn";
            this.heading.TextAlign = ContentAlignment.MiddleLeft;

            this.description.Dock = DockStyle.Fill;
            this.description.ForeColor = Color.FromArgb(109, 96, 88);
            this.description.Margin = new Padding(0);
            this.description.Name = "description";
            this.description.Text = "Thẻ dùng để xem trước. Mã chứa nội dung mẫu của phiên bàn.";

            this.card.Anchor = AnchorStyles.Top | AnchorStyles.Bottom;
            this.card.BackColor = Color.White;
            this.card.ColumnCount = 1;
            this.card.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.card.Controls.Add(this.brand, 0, 0);
            this.card.Controls.Add(this.tableLabel, 0, 1);
            this.card.Controls.Add(this.qrPicture, 0, 2);
            this.card.Controls.Add(this.expiryLabel, 0, 3);
            this.card.Margin = new Padding(0, 0, 0, 12);
            this.card.Name = "card";
            this.card.Padding = new Padding(12, 7, 12, 7);
            this.card.RowCount = 4;
            this.card.RowStyles.Add(new RowStyle(SizeType.Absolute, 38F));
            this.card.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            this.card.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.card.RowStyles.Add(new RowStyle(SizeType.Absolute, 29F));
            this.card.Size = new Size(285, 327);

            this.brand.Dock = DockStyle.Fill;
            this.brand.Font = new Font("Georgia", 18F, FontStyle.Bold);
            this.brand.Name = "brand";
            this.brand.Text = "Hiên Cà Phê";
            this.brand.TextAlign = ContentAlignment.MiddleCenter;

            this.tableLabel.Dock = DockStyle.Fill;
            this.tableLabel.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            this.tableLabel.Name = "tableLabel";
            this.tableLabel.TextAlign = ContentAlignment.MiddleCenter;

            this.qrPicture.AccessibleName = "Hình mã QR mẫu";
            this.qrPicture.BackColor = Color.White;
            this.qrPicture.Dock = DockStyle.Fill;
            this.qrPicture.Margin = new Padding(0);
            this.qrPicture.Name = "qrPicture";
            this.qrPicture.SizeMode = PictureBoxSizeMode.Zoom;
            this.qrPicture.TabStop = false;

            this.expiryLabel.Dock = DockStyle.Fill;
            this.expiryLabel.Name = "expiryLabel";
            this.expiryLabel.TextAlign = ContentAlignment.MiddleCenter;

            this.payloadLabel.Dock = DockStyle.Fill;
            this.payloadLabel.Margin = new Padding(0);
            this.payloadLabel.Name = "payloadLabel";
            this.payloadLabel.Text = "Nội dung mã QR mẫu";

            this.payloadInput.AccessibleName = "Nội dung mã QR mẫu";
            this.payloadInput.BackColor = Color.White;
            this.payloadInput.Dock = DockStyle.Top;
            this.payloadInput.Margin = new Padding(0);
            this.payloadInput.Name = "payloadInput";
            this.payloadInput.ReadOnly = true;
            this.payloadInput.TabIndex = 0;

            this.feedback.Dock = DockStyle.Fill;
            this.feedback.ForeColor = Color.FromArgb(109, 96, 88);
            this.feedback.Margin = new Padding(0);
            this.feedback.Name = "feedback";

            this.footer.Controls.Add(this.closeButton);
            this.footer.Controls.Add(this.printButton);
            this.footer.Controls.Add(this.saveButton);
            this.footer.Controls.Add(this.copyButton);
            this.footer.Dock = DockStyle.Fill;
            this.footer.FlowDirection = FlowDirection.RightToLeft;
            this.footer.Margin = new Padding(0);
            this.footer.Name = "footer";
            this.footer.TabIndex = 1;
            this.footer.WrapContents = false;

            this.closeButton.BackColor = Color.FromArgb(255, 255, 255);
            this.closeButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.closeButton.FlatStyle = FlatStyle.Flat;
            this.closeButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.closeButton.Name = "closeButton";
            this.closeButton.Size = new Size(74, 34);
            this.closeButton.TabIndex = 3;
            this.closeButton.Text = "Đóng";
            this.closeButton.UseVisualStyleBackColor = false;
            this.closeButton.DialogResult = DialogResult.Cancel;

            this.printButton.BackColor = Color.FromArgb(62, 39, 35);
            this.printButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.printButton.FlatStyle = FlatStyle.Flat;
            this.printButton.ForeColor = Color.White;
            this.printButton.Name = "printButton";
            this.printButton.Size = new Size(108, 34);
            this.printButton.TabIndex = 2;
            this.printButton.Text = "Xem bản in";
            this.printButton.UseVisualStyleBackColor = false;
            this.printButton.Click += new System.EventHandler(this.printButton_Click);

            this.saveButton.BackColor = Color.FromArgb(255, 255, 255);
            this.saveButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.saveButton.FlatStyle = FlatStyle.Flat;
            this.saveButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.saveButton.Name = "saveButton";
            this.saveButton.Size = new Size(89, 34);
            this.saveButton.TabIndex = 1;
            this.saveButton.Text = "Lưu PNG";
            this.saveButton.UseVisualStyleBackColor = false;
            this.saveButton.Click += new System.EventHandler(this.saveButton_Click);

            this.copyButton.BackColor = Color.FromArgb(255, 255, 255);
            this.copyButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.copyButton.FlatStyle = FlatStyle.Flat;
            this.copyButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.copyButton.Name = "copyButton";
            this.copyButton.Size = new Size(89, 34);
            this.copyButton.TabIndex = 0;
            this.copyButton.Text = "Sao chép";
            this.copyButton.UseVisualStyleBackColor = false;
            this.copyButton.Click += new System.EventHandler(this.copyButton_Click);

            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.closeButton;
            this.ClientSize = new Size(510, 565);
            this.Controls.Add(this.layout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.MinimumSize = new Size(480, 540);
            this.Name = "QrCardForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Thẻ QR mẫu — Hiên Cà Phê";
            this.footer.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)this.qrPicture).EndInit();
            this.card.ResumeLayout(false);
            this.layout.ResumeLayout(false);
            this.layout.PerformLayout();
            this.ResumeLayout(false);
        }
    }
}
