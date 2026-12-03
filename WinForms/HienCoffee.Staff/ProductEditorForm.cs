using System;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class ProductEditorForm : Form
    {
        private MenuPreviewCatalog catalog;
        private MenuProduct original;
        private MenuPhoto displayedPhoto = MenuPhoto.None;

        public ProductEditorForm()
        {
            InitializeComponent();
            photoInput.Items.AddRange(MenuPhoto.Options.ToArray());
            photoInput.SelectedItem = MenuPhoto.None;
            statusInput.SelectedIndex = 0;
            availabilityInput.SelectedIndex = 0;
        }

        internal ProductEditorForm(MenuPreviewCatalog catalog, MenuProduct product, bool allowUpload = false) : this()
        {
            this.catalog = catalog;
            if (allowUpload) photoInput.Items.Add(MenuPhoto.UploadChoice);
            if (product?.Photo == MenuPhoto.StoredUpload) photoInput.Items.Add(MenuPhoto.StoredUpload);
            original = product;
            foreach (MenuOption topping in catalog.Toppings.OrderBy(item => item.Name, MenuPreviewCatalog.NameComparer))
            {
                toppingInput.Items.Add(topping, product?.Toppings.Contains(topping) == true);
            }
            categoryInput.Items.AddRange(catalog.Categories.OrderBy(category => category.Name, MenuPreviewCatalog.NameComparer).ToArray());

            if (product != null)
            {
                titleLabel.Text = "Sửa đồ uống";
                nameInput.Text = product.Name;
                categoryInput.SelectedItem = product.Category;
                priceInput.Text = product.Price.ToString(CultureInfo.InvariantCulture);
                descriptionInput.Text = product.Description;
                photoInput.SelectedItem = product.Photo;
                statusInput.SelectedIndex = product.Active ? 0 : 1;
                availabilityInput.SelectedIndex = product.Available ? 0 : 1;
            }
            UpdateConfirmation();
        }

        internal MenuProduct SavedProduct { get; private set; }

        private void categoryInput_Format(object sender, ListControlConvertEventArgs e)
        {
            var category = (MenuCategory)e.ListItem;
            e.Value = category.Active ? category.Name : category.Name + " · Đã ngừng";
        }

        private void toppingInput_Format(object sender, ListControlConvertEventArgs e)
        {
            var topping = (MenuOption)e.ListItem;
            e.Value = topping.Active ? topping.Name : topping.Name + " · Đã ngừng";
        }

        private void photoInput_SelectedIndexChanged(object sender, EventArgs e)
        {
            MenuPhoto selected = photoInput.SelectedItem as MenuPhoto;
            if (selected == MenuPhoto.UploadChoice)
            {
                ChooseUpload();
                return;
            }
            displayedPhoto = selected ?? MenuPhoto.None;
            Image previous = previewImage.Image;
            try { previewImage.Image = selected?.Open(); }
            catch (ArgumentException) { previewImage.Image = null; }
            previous?.Dispose();
            emptyPhoto.Visible = previewImage.Image == null;
        }

        private void ChooseUpload()
        {
            string issue = null;
            MenuPhoto result = displayedPhoto;
            using (var dialog = new OpenFileDialog { Filter = "Ảnh JPEG, PNG hoặc WebP|*.jpg;*.jpeg;*.png;*.webp" })
            {
                if (dialog.ShowDialog(this) == DialogResult.OK)
                {
                    try
                    {
                        var file = new FileInfo(dialog.FileName);
                        if (file.Length > 750 * 1024) throw new InvalidOperationException("Ảnh tải lên tối đa 750 KiB.");
                        result = MenuPhoto.FromUpload(file.Name, File.ReadAllBytes(file.FullName));
                        photoInput.Items.Insert(photoInput.Items.IndexOf(MenuPhoto.UploadChoice), result);
                    }
                    catch (IOException) { issue = "Chưa đọc được tệp ảnh."; }
                    catch (UnauthorizedAccessException) { issue = "Chưa có quyền đọc tệp ảnh."; }
                    catch (InvalidOperationException error) { issue = error.Message; }
                }
            }
            photoInput.SelectedItem = result;
            if (issue != null) messageLabel.Text = issue;
        }

        private void statusInput_SelectedIndexChanged(object sender, EventArgs e)
        {
            UpdateConfirmation();
        }

        private void UpdateConfirmation()
        {
            confirmInactive.Visible = original?.Active == true && statusInput.SelectedIndex == 1;
            confirmInactive.Checked = false;
            messageLabel.Text = string.Empty;
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            string name = nameInput.Text.Trim();
            var category = categoryInput.SelectedItem as MenuCategory;
            bool active = statusInput.SelectedIndex == 0;

            if (string.IsNullOrEmpty(name))
            {
                messageLabel.Text = "Vui lòng nhập tên đồ uống.";
                nameInput.Focus();
                return;
            }
            if (category == null)
            {
                messageLabel.Text = "Vui lòng chọn danh mục.";
                categoryInput.Focus();
                return;
            }
            if (!long.TryParse(priceInput.Text.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out long price))
            {
                messageLabel.Text = "Giá phải là số nguyên VND không âm trong phạm vi hỗ trợ.";
                priceInput.Focus();
                return;
            }
            if (active && availabilityInput.SelectedIndex == 0 && price == 0)
            {
                messageLabel.Text = "Đồ uống đang bán cần có giá lớn hơn 0 ₫.";
                priceInput.Focus();
                return;
            }
            if (catalog.Products.Any(product => product != original && product.Category == category &&
                string.Equals(product.Name, name, StringComparison.Ordinal)))
            {
                messageLabel.Text = "Tên đồ uống đã tồn tại trong danh mục này.";
                nameInput.Focus();
                return;
            }
            if (!active && original?.Active == true && !confirmInactive.Checked)
            {
                messageLabel.Text = "Xác nhận việc ngừng hoạt động trước khi lưu.";
                confirmInactive.Focus();
                return;
            }

            if (toppingInput.CheckedItems.Count > 100)
            {
                messageLabel.Text = "Chọn tối đa 100 topping cho một đồ uống.";
                toppingInput.Focus();
                return;
            }

            SavedProduct = new MenuProduct(name, category, price, descriptionInput.Text.Trim(),
                (MenuPhoto)photoInput.SelectedItem, active, availabilityInput.SelectedIndex == 0, original?.Id);
            if (original != null)
            {
                SavedProduct.Sizes.AddRange(original.Sizes);
            }
            SavedProduct.Toppings.AddRange(toppingInput.CheckedItems.Cast<MenuOption>());
            DialogResult = DialogResult.OK;
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing && previewImage != null)
            {
                previewImage.Image?.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
