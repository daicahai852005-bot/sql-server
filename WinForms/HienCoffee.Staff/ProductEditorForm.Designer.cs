using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class ProductEditorForm
    {
        private TableLayoutPanel layout;
        private Label titleLabel;
        private Label previewLabel;
        private TableLayoutPanel fieldsLayout;
        private Label nameLabel;
        private TextBox nameInput;
        private Label categoryLabel;
        private ComboBox categoryInput;
        private Label priceLabel;
        private TextBox priceInput;
        private Label descriptionLabel;
        private TextBox descriptionInput;
        private Label statusLabel;
        private ComboBox statusInput;
        private Label availabilityLabel;
        private ComboBox availabilityInput;
        private CheckBox confirmInactive;
        private TableLayoutPanel photoLayout;
        private Label photoLabel;
        private ComboBox photoInput;
        private Panel imagePanel;
        private Label toppingLabel;
        private CheckedListBox toppingInput;
        private PictureBox previewImage;
        private Label emptyPhoto;
        private Label messageLabel;
        private FlowLayoutPanel footer;
        private Button cancelButton;
        private Button saveButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.titleLabel = new Label();
            this.previewLabel = new Label();
            this.fieldsLayout = new TableLayoutPanel();
            this.nameLabel = new Label();
            this.nameInput = new TextBox();
            this.categoryLabel = new Label();
            this.categoryInput = new ComboBox();
            this.priceLabel = new Label();
            this.priceInput = new TextBox();
            this.descriptionLabel = new Label();
            this.descriptionInput = new TextBox();
            this.statusLabel = new Label();
            this.statusInput = new ComboBox();
            this.availabilityLabel = new Label();
            this.availabilityInput = new ComboBox();
            this.confirmInactive = new CheckBox();
            this.photoLayout = new TableLayoutPanel();
            this.photoLabel = new Label();
            this.photoInput = new ComboBox();
            this.imagePanel = new Panel();
            this.toppingLabel = new Label();
            this.toppingInput = new CheckedListBox();
            this.previewImage = new PictureBox();
            this.emptyPhoto = new Label();
            this.messageLabel = new Label();
            this.footer = new FlowLayoutPanel();
            this.cancelButton = new StaffButton();
            this.saveButton = new StaffButton();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.fieldsLayout.SuspendLayout();
            this.photoLayout.SuspendLayout();
            this.imagePanel.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.previewImage).BeginInit();
            this.footer.SuspendLayout();

            this.layout.ColumnCount = 2;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 58F));
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 42F));
            this.layout.Controls.Add(this.titleLabel, 0, 0);
            this.layout.Controls.Add(this.previewLabel, 0, 1);
            this.layout.Controls.Add(this.fieldsLayout, 0, 2);
            this.layout.Controls.Add(this.photoLayout, 1, 2);
            this.layout.Controls.Add(this.messageLabel, 0, 3);
            this.layout.Controls.Add(this.footer, 0, 4);
            this.layout.SetColumnSpan(this.titleLabel, 2);
            this.layout.SetColumnSpan(this.previewLabel, 2);
            this.layout.SetColumnSpan(this.messageLabel, 2);
            this.layout.SetColumnSpan(this.footer, 2);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.Padding = new Padding(20, 14, 20, 12);
            this.layout.RowCount = 5;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 33F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 42F));

            this.titleLabel.Dock = DockStyle.Fill;
            this.titleLabel.Font = new Font("Georgia", 20F, FontStyle.Bold);
            this.titleLabel.Margin = new Padding(0);
            this.titleLabel.Name = "titleLabel";
            this.titleLabel.Text = "Thêm đồ uống";
            this.titleLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.previewLabel.Dock = DockStyle.Fill;
            this.previewLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.previewLabel.Margin = new Padding(0);
            this.previewLabel.Name = "previewLabel";
            this.previewLabel.Text = "Bản xem trước · Dữ liệu mẫu";

            this.fieldsLayout.ColumnCount = 1;
            this.fieldsLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.fieldsLayout.Controls.Add(this.nameLabel, 0, 0);
            this.fieldsLayout.Controls.Add(this.nameInput, 0, 1);
            this.fieldsLayout.Controls.Add(this.categoryLabel, 0, 2);
            this.fieldsLayout.Controls.Add(this.categoryInput, 0, 3);
            this.fieldsLayout.Controls.Add(this.priceLabel, 0, 4);
            this.fieldsLayout.Controls.Add(this.priceInput, 0, 5);
            this.fieldsLayout.Controls.Add(this.descriptionLabel, 0, 6);
            this.fieldsLayout.Controls.Add(this.descriptionInput, 0, 7);
            this.fieldsLayout.Controls.Add(this.statusLabel, 0, 8);
            this.fieldsLayout.Controls.Add(this.statusInput, 0, 9);
            this.fieldsLayout.Controls.Add(this.availabilityLabel, 0, 10);
            this.fieldsLayout.Controls.Add(this.availabilityInput, 0, 11);
            this.fieldsLayout.Controls.Add(this.confirmInactive, 0, 12);
            this.fieldsLayout.Dock = DockStyle.Fill;
            this.fieldsLayout.Margin = new Padding(0, 0, 18, 0);
            this.fieldsLayout.Name = "fieldsLayout";
            this.fieldsLayout.RowCount = 13;
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 72F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 21F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 30F));

            this.nameLabel.Dock = DockStyle.Fill;
            this.nameLabel.Margin = new Padding(0);
            this.nameLabel.Name = "nameLabel";
            this.nameLabel.Text = "Tên đồ uống";

            this.nameInput.AccessibleName = "Tên đồ uống";
            this.nameInput.Dock = DockStyle.Top;
            this.nameInput.Margin = new Padding(0, 0, 0, 7);
            this.nameInput.Name = "nameInput";
            this.nameInput.TabIndex = 0;
            this.nameInput.MaxLength = 100;

            this.categoryLabel.Dock = DockStyle.Fill;
            this.categoryLabel.Margin = new Padding(0);
            this.categoryLabel.Name = "categoryLabel";
            this.categoryLabel.Text = "Danh mục";

            this.categoryInput.AccessibleName = "Danh mục";
            this.categoryInput.Dock = DockStyle.Top;
            this.categoryInput.Margin = new Padding(0, 0, 0, 7);
            this.categoryInput.Name = "categoryInput";
            this.categoryInput.TabIndex = 1;
            this.categoryInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.categoryInput.FormattingEnabled = true;
            this.categoryInput.Format += new ListControlConvertEventHandler(this.categoryInput_Format);

            this.priceLabel.Dock = DockStyle.Fill;
            this.priceLabel.Margin = new Padding(0);
            this.priceLabel.Name = "priceLabel";
            this.priceLabel.Text = "Giá bán (₫)";

            this.priceInput.AccessibleName = "Giá bán (₫)";
            this.priceInput.Dock = DockStyle.Top;
            this.priceInput.Margin = new Padding(0, 0, 0, 7);
            this.priceInput.Name = "priceInput";
            this.priceInput.TabIndex = 2;
            this.priceInput.MaxLength = 19;

            this.descriptionLabel.Dock = DockStyle.Fill;
            this.descriptionLabel.Margin = new Padding(0);
            this.descriptionLabel.Name = "descriptionLabel";
            this.descriptionLabel.Text = "Mô tả";

            this.descriptionInput.AccessibleName = "Mô tả";
            this.descriptionInput.Dock = DockStyle.Fill;
            this.descriptionInput.Margin = new Padding(0, 0, 0, 7);
            this.descriptionInput.Name = "descriptionInput";
            this.descriptionInput.TabIndex = 3;
            this.descriptionInput.MaxLength = 500;
            this.descriptionInput.Multiline = true;
            this.descriptionInput.ScrollBars = ScrollBars.Vertical;

            this.statusLabel.Dock = DockStyle.Fill;
            this.statusLabel.Margin = new Padding(0);
            this.statusLabel.Name = "statusLabel";
            this.statusLabel.Text = "Trạng thái";

            this.statusInput.AccessibleName = "Trạng thái";
            this.statusInput.Dock = DockStyle.Top;
            this.statusInput.Margin = new Padding(0, 0, 0, 7);
            this.statusInput.Name = "statusInput";
            this.statusInput.TabIndex = 4;
            this.statusInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.statusInput.Items.AddRange(new object[] { "Hoạt động", "Đã ngừng" });
            this.statusInput.SelectedIndexChanged += new System.EventHandler(this.statusInput_SelectedIndexChanged);

            this.availabilityLabel.Dock = DockStyle.Fill;
            this.availabilityLabel.Margin = new Padding(0);
            this.availabilityLabel.Name = "availabilityLabel";
            this.availabilityLabel.Text = "Tình trạng phục vụ";

            this.availabilityInput.AccessibleName = "Tình trạng phục vụ";
            this.availabilityInput.Dock = DockStyle.Top;
            this.availabilityInput.Margin = new Padding(0, 0, 0, 7);
            this.availabilityInput.Name = "availabilityInput";
            this.availabilityInput.TabIndex = 5;
            this.availabilityInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.availabilityInput.Items.AddRange(new object[] { "Cho phép phục vụ", "Tạm hết" });

            this.confirmInactive.AutoSize = true;
            this.confirmInactive.Margin = new Padding(0);
            this.confirmInactive.Name = "confirmInactive";
            this.confirmInactive.TabIndex = 6;
            this.confirmInactive.Text = "Xác nhận ngừng hoạt động đồ uống";
            this.confirmInactive.Visible = false;

            this.photoLayout.BackColor = Color.White;
            this.photoLayout.ColumnCount = 1;
            this.photoLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.photoLayout.Controls.Add(this.photoLabel, 0, 0);
            this.photoLayout.Controls.Add(this.photoInput, 0, 1);
            this.photoLayout.Controls.Add(this.imagePanel, 0, 2);
            this.photoLayout.Controls.Add(this.toppingLabel, 0, 3);
            this.photoLayout.Controls.Add(this.toppingInput, 0, 4);
            this.photoLayout.Dock = DockStyle.Fill;
            this.photoLayout.Margin = new Padding(0, 0, 0, 22);
            this.photoLayout.Name = "photoLayout";
            this.photoLayout.Padding = new Padding(11);
            this.photoLayout.RowCount = 5;
            this.photoLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 25F));
            this.photoLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38F));
            this.photoLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.photoLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            this.photoLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 95F));

            this.photoLabel.Dock = DockStyle.Fill;
            this.photoLabel.Margin = new Padding(0);
            this.photoLabel.Name = "photoLabel";
            this.photoLabel.Text = "Ảnh đồ uống";

            this.photoInput.AccessibleName = "Chọn ảnh đồ uống";
            this.photoInput.Dock = DockStyle.Top;
            this.photoInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.photoInput.Margin = new Padding(0);
            this.photoInput.Name = "photoInput";
            this.photoInput.SelectedIndexChanged += new System.EventHandler(this.photoInput_SelectedIndexChanged);

            this.toppingLabel.Dock = DockStyle.Fill;
            this.toppingLabel.Margin = new Padding(0, 6, 0, 0);
            this.toppingLabel.Name = "toppingLabel";
            this.toppingLabel.Text = "Topping dùng kèm";

            this.toppingInput.AccessibleName = "Topping dùng kèm";
            this.toppingInput.CheckOnClick = true;
            this.toppingInput.Dock = DockStyle.Fill;
            this.toppingInput.FormattingEnabled = true;
            this.toppingInput.IntegralHeight = false;
            this.toppingInput.Margin = new Padding(0);
            this.toppingInput.Name = "toppingInput";
            this.toppingInput.Format += new ListControlConvertEventHandler(this.toppingInput_Format);

            this.imagePanel.BackColor = Color.FromArgb(245, 240, 232);
            this.imagePanel.Controls.Add(this.emptyPhoto);
            this.imagePanel.Controls.Add(this.previewImage);
            this.imagePanel.Dock = DockStyle.Fill;
            this.imagePanel.Margin = new Padding(0);
            this.imagePanel.Name = "imagePanel";

            this.previewImage.AccessibleName = "Ảnh xem trước";
            this.previewImage.Dock = DockStyle.Fill;
            this.previewImage.Name = "previewImage";
            this.previewImage.SizeMode = PictureBoxSizeMode.Zoom;
            this.previewImage.TabStop = false;

            this.emptyPhoto.Dock = DockStyle.Fill;
            this.emptyPhoto.ForeColor = Color.FromArgb(109, 96, 88);
            this.emptyPhoto.Name = "emptyPhoto";
            this.emptyPhoto.Text = "Chưa chọn ảnh";
            this.emptyPhoto.TextAlign = ContentAlignment.MiddleCenter;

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
            this.cancelButton.Size = new Size(88, 34);
            this.cancelButton.TabIndex = 1;
            this.cancelButton.Text = "Đóng";

            this.AcceptButton = this.saveButton;
            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.cancelButton;
            this.ClientSize = new Size(755, 584);
            this.Controls.Add(this.layout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.Name = "ProductEditorForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Đồ uống — Biển Cà Phê";
            this.footer.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)this.previewImage).EndInit();
            this.imagePanel.ResumeLayout(false);
            this.photoLayout.ResumeLayout(false);
            this.photoLayout.PerformLayout();
            this.fieldsLayout.ResumeLayout(false);
            this.fieldsLayout.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
