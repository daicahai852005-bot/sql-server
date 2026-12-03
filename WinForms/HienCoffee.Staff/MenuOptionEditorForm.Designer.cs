using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class MenuOptionEditorForm
    {
        private TableLayoutPanel layout;
        private Label titleLabel;
        private Label previewLabel;
        private Label nameLabel;
        private TextBox nameInput;
        private Label priceLabel;
        private TextBox priceInput;
        private Label statusLabel;
        private ComboBox statusInput;
        private CheckBox confirmInactive;
        private Label messageLabel;
        private FlowLayoutPanel footer;
        private Button cancelButton;
        private Button saveButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.titleLabel = new Label();
            this.previewLabel = new Label();
            this.nameLabel = new Label();
            this.nameInput = new TextBox();
            this.priceLabel = new Label();
            this.priceInput = new TextBox();
            this.statusLabel = new Label();
            this.statusInput = new ComboBox();
            this.confirmInactive = new CheckBox();
            this.messageLabel = new Label();
            this.footer = new FlowLayoutPanel();
            this.cancelButton = new StaffButton();
            this.saveButton = new StaffButton();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.footer.SuspendLayout();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.titleLabel, 0, 0);
            this.layout.Controls.Add(this.previewLabel, 0, 1);
            this.layout.Controls.Add(this.nameLabel, 0, 2);
            this.layout.Controls.Add(this.nameInput, 0, 3);
            this.layout.Controls.Add(this.priceLabel, 0, 4);
            this.layout.Controls.Add(this.priceInput, 0, 5);
            this.layout.Controls.Add(this.statusLabel, 0, 6);
            this.layout.Controls.Add(this.statusInput, 0, 7);
            this.layout.Controls.Add(this.confirmInactive, 0, 8);
            this.layout.Controls.Add(this.messageLabel, 0, 9);
            this.layout.Controls.Add(this.footer, 0, 10);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.Padding = new Padding(20, 13, 20, 12);
            this.layout.RowCount = 11;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 44F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 22F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 22F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 35F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 22F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 37F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 50F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));

            this.titleLabel.Dock = DockStyle.Fill;
            this.titleLabel.Font = new Font("Georgia", 20F, FontStyle.Bold);
            this.titleLabel.Margin = new Padding(0);
            this.titleLabel.Name = "titleLabel";
            this.titleLabel.Text = "Thêm topping";
            this.titleLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.previewLabel.Dock = DockStyle.Fill;
            this.previewLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.previewLabel.Margin = new Padding(0);
            this.previewLabel.Name = "previewLabel";
            this.previewLabel.Text = "Bản xem trước · Dữ liệu mẫu";

            this.nameLabel.Dock = DockStyle.Fill;
            this.nameLabel.Margin = new Padding(0);
            this.nameLabel.Name = "nameLabel";
            this.nameLabel.TabIndex = 0;
            this.nameLabel.Text = "&Tên topping";

            this.nameInput.AccessibleName = "Tên topping";
            this.nameInput.Dock = DockStyle.Top;
            this.nameInput.Margin = new Padding(0);
            this.nameInput.MaxLength = 100;
            this.nameInput.Name = "nameInput";
            this.nameInput.TabIndex = 1;

            this.priceLabel.Dock = DockStyle.Fill;
            this.priceLabel.Margin = new Padding(0);
            this.priceLabel.Name = "priceLabel";
            this.priceLabel.TabIndex = 2;
            this.priceLabel.Text = "Giá (₫)";

            this.priceInput.AccessibleName = "Giá";
            this.priceInput.Dock = DockStyle.Top;
            this.priceInput.Margin = new Padding(0);
            this.priceInput.MaxLength = 19;
            this.priceInput.Name = "priceInput";
            this.priceInput.TabIndex = 3;

            this.statusLabel.Dock = DockStyle.Fill;
            this.statusLabel.Margin = new Padding(0);
            this.statusLabel.Name = "statusLabel";
            this.statusLabel.TabIndex = 4;
            this.statusLabel.Text = "&Trạng thái";

            this.statusInput.AccessibleName = "Trạng thái";
            this.statusInput.Dock = DockStyle.Top;
            this.statusInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.statusInput.Items.AddRange(new object[] { "Hoạt động", "Đã ngừng" });
            this.statusInput.Margin = new Padding(0);
            this.statusInput.Name = "statusInput";
            this.statusInput.TabIndex = 5;
            this.statusInput.SelectedIndexChanged += new System.EventHandler(this.statusInput_SelectedIndexChanged);

            this.confirmInactive.AutoSize = true;
            this.confirmInactive.Margin = new Padding(0);
            this.confirmInactive.Name = "confirmInactive";
            this.confirmInactive.TabIndex = 6;
            this.confirmInactive.Text = "Xác nhận ngừng hoạt động";
            this.confirmInactive.Visible = false;

            this.messageLabel.Dock = DockStyle.Fill;
            this.messageLabel.ForeColor = Color.FromArgb(160, 52, 49);
            this.messageLabel.Margin = new Padding(0);
            this.messageLabel.Name = "messageLabel";

            this.footer.Controls.Add(this.saveButton);
            this.footer.Controls.Add(this.cancelButton);
            this.footer.Dock = DockStyle.Fill;
            this.footer.FlowDirection = FlowDirection.RightToLeft;
            this.footer.Margin = new Padding(0);
            this.footer.Name = "footer";
            this.footer.TabIndex = 7;

            this.saveButton.BackColor = Color.FromArgb(62, 39, 35);
            this.saveButton.FlatAppearance.BorderSize = 0;
            this.saveButton.FlatStyle = FlatStyle.Flat;
            this.saveButton.ForeColor = Color.White;
            this.saveButton.Name = "saveButton";
            this.saveButton.Size = new Size(120, 34);
            this.saveButton.Text = "Lưu bản mẫu";
            this.saveButton.UseVisualStyleBackColor = false;
            this.saveButton.Click += new System.EventHandler(this.saveButton_Click);

            this.cancelButton.DialogResult = DialogResult.Cancel;
            this.cancelButton.Name = "cancelButton";
            this.cancelButton.Size = new Size(86, 34);
            this.cancelButton.TabIndex = 1;
            this.cancelButton.Text = "Đóng";

            this.AcceptButton = this.saveButton;
            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.cancelButton;
            this.ClientSize = new Size(474, 416);
            this.Controls.Add(this.layout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.Name = "MenuOptionEditorForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Tùy chọn đồ uống — Hiên Cà Phê";
            this.footer.ResumeLayout(false);
            this.layout.ResumeLayout(false);
            this.layout.PerformLayout();
            this.ResumeLayout(false);
        }
    }
}
