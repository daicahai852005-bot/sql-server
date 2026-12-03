using System;
using System.Collections.Generic;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class CategoryEditorForm : Form
    {
        private readonly HashSet<string> existingNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly bool confirmWhenDeactivating;

        public CategoryEditorForm()
        {
            InitializeComponent();
            statusInput.SelectedIndex = 0;
        }

        internal CategoryEditorForm(string name, bool active, IEnumerable<string> existingNames) : this()
        {
            this.existingNames.UnionWith(existingNames);
            confirmWhenDeactivating = name != null && active;

            titleLabel.Text = name == null ? "Thêm danh mục" : "Sửa danh mục";
            nameInput.Text = name ?? string.Empty;
            statusInput.SelectedIndex = active ? 0 : 1;
            UpdateConfirmation();
        }

        internal string CategoryName { get; private set; }
        internal bool IsCategoryActive { get; private set; }

        private void statusInput_SelectedIndexChanged(object sender, EventArgs e)
        {
            UpdateConfirmation();
        }

        private void UpdateConfirmation()
        {
            confirmInactive.Visible = confirmWhenDeactivating && statusInput.SelectedIndex == 1;
            confirmInactive.Checked = false;
            messageLabel.Text = string.Empty;
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            string name = nameInput.Text.Trim();
            bool active = statusInput.SelectedIndex == 0;

            if (name.Length == 0 || name.Length > 100)
            {
                messageLabel.Text = "Vui lòng nhập tên danh mục từ 1 đến 100 ký tự.";
                nameInput.Focus();
                return;
            }
            if (existingNames.Contains(name))
            {
                messageLabel.Text = "Tên danh mục đã tồn tại.";
                nameInput.Focus();
                return;
            }
            if (!active && confirmWhenDeactivating && !confirmInactive.Checked)
            {
                messageLabel.Text = "Xác nhận việc ngừng hoạt động trước khi lưu.";
                confirmInactive.Focus();
                return;
            }

            CategoryName = name;
            IsCategoryActive = active;
            DialogResult = DialogResult.OK;
        }
    }
}
