using System.ComponentModel;
using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class LoginForm
    {
        private TableLayoutPanel splitLayout;
        private CoverImagePanel photoPanel;
        private Label brandBadge;
        private TableLayoutPanel centerLayout;
        private TableLayoutPanel fieldsLayout;
        private Label titleLabel;
        private Label descriptionLabel;
        private Label emailLabel;
        private Panel emailFrame;
        private TextBox emailInput;
        private Label passwordLabel;
        private Panel passwordFrame;
        private TextBox passwordInput;
        private Button signInButton;
        private Label statusLabel;
        private Button previewButton;

        private void InitializeComponent()
        {
            var resources = new ComponentResourceManager(typeof(LoginForm));
            this.splitLayout = new TableLayoutPanel();
            this.photoPanel = new CoverImagePanel();
            this.brandBadge = new Label();
            this.centerLayout = new TableLayoutPanel();
            this.fieldsLayout = new TableLayoutPanel();
            this.titleLabel = new Label();
            this.descriptionLabel = new Label();
            this.emailLabel = new Label();
            this.emailFrame = new Panel();
            this.emailInput = new TextBox();
            this.passwordLabel = new Label();
            this.passwordFrame = new Panel();
            this.passwordInput = new TextBox();
            this.signInButton = new Button();
            this.statusLabel = new Label();
            this.previewButton = new Button();
            this.splitLayout.SuspendLayout();
            this.photoPanel.SuspendLayout();
            this.centerLayout.SuspendLayout();
            this.fieldsLayout.SuspendLayout();
            this.emailFrame.SuspendLayout();
            this.passwordFrame.SuspendLayout();
            this.SuspendLayout();

            this.splitLayout.ColumnCount = 2;
            this.splitLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 51F));
            this.splitLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 49F));
            this.splitLayout.Controls.Add(this.photoPanel, 0, 0);
            this.splitLayout.Controls.Add(this.centerLayout, 1, 0);
            this.splitLayout.Dock = DockStyle.Fill;
            this.splitLayout.Name = "splitLayout";
            this.splitLayout.RowCount = 1;
            this.splitLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.photoPanel.BackColor = Color.FromArgb(62, 39, 35);
            this.photoPanel.BackgroundImage = (Image)resources.GetObject("photoPanel.BackgroundImage");
            this.photoPanel.Controls.Add(this.brandBadge);
            this.photoPanel.Dock = DockStyle.Fill;
            this.photoPanel.Margin = new Padding(0);
            this.photoPanel.Name = "photoPanel";

            this.brandBadge.AutoSize = true;
            this.brandBadge.BackColor = Color.FromArgb(62, 39, 35);
            this.brandBadge.Font = new Font("Georgia", 16F, FontStyle.Bold);
            this.brandBadge.ForeColor = Color.FromArgb(245, 240, 232);
            this.brandBadge.Location = new Point(25, 25);
            this.brandBadge.Name = "brandBadge";
            this.brandBadge.Padding = new Padding(12, 8, 12, 9);
            this.brandBadge.Text = "Hiên Cà Phê";

            this.centerLayout.ColumnCount = 3;
            this.centerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            this.centerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 380F));
            this.centerLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50F));
            this.centerLayout.Controls.Add(this.fieldsLayout, 1, 1);
            this.centerLayout.Dock = DockStyle.Fill;
            this.centerLayout.Margin = new Padding(0);
            this.centerLayout.Name = "centerLayout";
            this.centerLayout.RowCount = 3;
            this.centerLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            this.centerLayout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            this.centerLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            this.centerLayout.TabIndex = 0;

            this.fieldsLayout.AutoSize = true;
            this.fieldsLayout.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            this.fieldsLayout.ColumnCount = 1;
            this.fieldsLayout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.fieldsLayout.Controls.Add(this.titleLabel, 0, 0);
            this.fieldsLayout.Controls.Add(this.descriptionLabel, 0, 1);
            this.fieldsLayout.Controls.Add(this.emailLabel, 0, 2);
            this.fieldsLayout.Controls.Add(this.emailFrame, 0, 3);
            this.fieldsLayout.Controls.Add(this.passwordLabel, 0, 4);
            this.fieldsLayout.Controls.Add(this.passwordFrame, 0, 5);
            this.fieldsLayout.Controls.Add(this.signInButton, 0, 6);
            this.fieldsLayout.Controls.Add(this.statusLabel, 0, 7);
            this.fieldsLayout.Controls.Add(this.previewButton, 0, 8);
            this.fieldsLayout.Dock = DockStyle.Fill;
            this.fieldsLayout.Margin = new Padding(0);
            this.fieldsLayout.Name = "fieldsLayout";
            this.fieldsLayout.RowCount = 9;
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 50F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 47F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 53F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 55F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48F));
            this.fieldsLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 41F));
            this.fieldsLayout.TabIndex = 0;

            this.titleLabel.Dock = DockStyle.Fill;
            this.titleLabel.Font = new Font("Georgia", 24F, FontStyle.Bold);
            this.titleLabel.Margin = new Padding(0);
            this.titleLabel.Name = "titleLabel";
            this.titleLabel.Text = "Đăng nhập nhân viên";
            this.titleLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.descriptionLabel.Dock = DockStyle.Fill;
            this.descriptionLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.descriptionLabel.Margin = new Padding(0, 2, 0, 0);
            this.descriptionLabel.Name = "descriptionLabel";
            this.descriptionLabel.Text = "Sử dụng tài khoản do quản trị viên cấp.";

            this.emailLabel.Dock = DockStyle.Fill;
            this.emailLabel.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            this.emailLabel.Margin = new Padding(0);
            this.emailLabel.Name = "emailLabel";
            this.emailLabel.TabIndex = 0;
            this.emailLabel.Text = "&Email công việc";

            this.emailFrame.BackColor = Color.White;
            this.emailFrame.BorderStyle = BorderStyle.FixedSingle;
            this.emailFrame.Controls.Add(this.emailInput);
            this.emailFrame.Dock = DockStyle.Fill;
            this.emailFrame.Margin = new Padding(0, 0, 0, 13);
            this.emailFrame.Name = "emailFrame";
            this.emailFrame.Size = new Size(380, 40);
            this.emailFrame.TabIndex = 1;

            this.emailInput.AccessibleName = "Email công việc";
            this.emailInput.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            this.emailInput.BackColor = Color.White;
            this.emailInput.BorderStyle = BorderStyle.None;
            this.emailInput.Font = new Font("Segoe UI", 12F);
            this.emailInput.ForeColor = Color.FromArgb(62, 39, 35);
            this.emailInput.Location = new Point(10, 8);
            this.emailInput.MaxLength = 254;
            this.emailInput.Name = "emailInput";
            this.emailInput.Size = new Size(358, 29);
            this.emailInput.TabIndex = 0;

            this.passwordLabel.Dock = DockStyle.Fill;
            this.passwordLabel.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            this.passwordLabel.Margin = new Padding(0);
            this.passwordLabel.Name = "passwordLabel";
            this.passwordLabel.TabIndex = 2;
            this.passwordLabel.Text = "&Mật khẩu";

            this.passwordFrame.BackColor = Color.White;
            this.passwordFrame.BorderStyle = BorderStyle.FixedSingle;
            this.passwordFrame.Controls.Add(this.passwordInput);
            this.passwordFrame.Dock = DockStyle.Fill;
            this.passwordFrame.Margin = new Padding(0, 0, 0, 15);
            this.passwordFrame.Name = "passwordFrame";
            this.passwordFrame.Size = new Size(380, 40);
            this.passwordFrame.TabIndex = 3;

            this.passwordInput.AccessibleName = "Mật khẩu";
            this.passwordInput.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            this.passwordInput.BackColor = Color.White;
            this.passwordInput.BorderStyle = BorderStyle.None;
            this.passwordInput.Font = new Font("Segoe UI", 12F);
            this.passwordInput.ForeColor = Color.FromArgb(62, 39, 35);
            this.passwordInput.Location = new Point(10, 8);
            this.passwordInput.MaxLength = 1024;
            this.passwordInput.Name = "passwordInput";
            this.passwordInput.Size = new Size(358, 29);
            this.passwordInput.TabIndex = 0;
            this.passwordInput.UseSystemPasswordChar = true;

            this.signInButton.BackColor = Color.FromArgb(62, 39, 35);
            this.signInButton.Cursor = Cursors.Hand;
            this.signInButton.Dock = DockStyle.Fill;
            this.signInButton.FlatAppearance.BorderSize = 0;
            this.signInButton.FlatAppearance.MouseOverBackColor = Color.FromArgb(90, 56, 50);
            this.signInButton.FlatStyle = FlatStyle.Flat;
            this.signInButton.Font = new Font("Segoe UI", 10F, FontStyle.Bold);
            this.signInButton.ForeColor = Color.White;
            this.signInButton.Margin = new Padding(0);
            this.signInButton.Name = "signInButton";
            this.signInButton.TabIndex = 4;
            this.signInButton.Text = "Đăng nhập";
            this.signInButton.UseVisualStyleBackColor = false;
            this.signInButton.Click += new System.EventHandler(this.signInButton_Click);

            this.statusLabel.AccessibleRole = AccessibleRole.StaticText;
            this.statusLabel.Dock = DockStyle.Fill;
            this.statusLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.statusLabel.Margin = new Padding(0, 9, 0, 0);
            this.statusLabel.Name = "statusLabel";
            this.statusLabel.Text = "Bản xem trước · Chưa kết nối xác thực.";

            this.previewButton.BackColor = Color.FromArgb(251, 248, 243);
            this.previewButton.Cursor = Cursors.Hand;
            this.previewButton.DialogResult = DialogResult.OK;
            this.previewButton.Dock = DockStyle.Fill;
            this.previewButton.FlatAppearance.BorderColor = Color.FromArgb(157, 134, 113);
            this.previewButton.FlatAppearance.MouseOverBackColor = Color.FromArgb(244, 232, 220);
            this.previewButton.FlatStyle = FlatStyle.Flat;
            this.previewButton.ForeColor = Color.FromArgb(62, 39, 35);
            this.previewButton.Margin = new Padding(0);
            this.previewButton.Name = "previewButton";
            this.previewButton.TabIndex = 5;
            this.previewButton.Text = "Xem thử bảng điều khiển";
            this.previewButton.UseVisualStyleBackColor = false;

            this.AcceptButton = this.signInButton;
            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.ClientSize = new Size(1120, 680);
            this.Controls.Add(this.splitLayout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MinimumSize = new Size(855, 540);
            this.Name = "LoginForm";
            this.StartPosition = FormStartPosition.CenterScreen;
            this.Text = "Hiên Cà Phê — Đăng nhập nhân viên";
            this.passwordFrame.ResumeLayout(false);
            this.emailFrame.ResumeLayout(false);
            this.fieldsLayout.ResumeLayout(false);
            this.centerLayout.ResumeLayout(false);
            this.centerLayout.PerformLayout();
            this.photoPanel.ResumeLayout(false);
            this.photoPanel.PerformLayout();
            this.splitLayout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
