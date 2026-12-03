using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class ProductsView : UserControl
    {
        private MenuPreviewCatalog catalog;

        public ProductsView()
        {
            InitializeComponent();
            statusFilter.SelectedIndex = 0;
        }

        internal void BindMenu(MenuPreviewCatalog menu)
        {
            catalog = menu;
            ReloadCatalog();
        }

        internal void ReloadCatalog()
        {
            MenuCategory previous = categoryFilter.SelectedItem as MenuCategory;
            categoryFilter.BeginUpdate();
            try
            {
                categoryFilter.Items.Clear();
                categoryFilter.Items.Add("Mọi danh mục");
                categoryFilter.Items.AddRange(catalog.Categories
                    .OrderBy(category => category.Name, MenuPreviewCatalog.NameComparer).ToArray());
                categoryFilter.SelectedIndex = 0;
                if (previous != null)
                {
                    categoryFilter.SelectedItem = previous;
                }
            }
            finally
            {
                categoryFilter.EndUpdate();
            }
            RefreshProducts();
        }

        private void filters_Changed(object sender, EventArgs e)
        {
            RefreshProducts();
        }

        private void RefreshProducts(MenuProduct selected = null)
        {
            if (catalog == null)
            {
                return;
            }

            string query = MenuPreviewCatalog.SearchKey(searchInput.Text);
            int filter = statusFilter.SelectedIndex;
            var category = categoryFilter.SelectedItem as MenuCategory;
            var filtered = catalog.Products
                .Where(product => (filter <= 0 || product.Active == (filter == 1)) &&
                    (category == null || category == product.Category) &&
                    MenuPreviewCatalog.SearchKey(product.Name).Contains(query))
                .OrderBy(product => product.Name, MenuPreviewCatalog.NameComparer)
                .ToList();

            productGrid.Rows.Clear();
            DataGridViewRow selectedRow = null;
            foreach (MenuProduct product in filtered)
            {
                string state = product.Active ? "Hoạt động" : "Đã ngừng";
                if (product.Active && !product.Available)
                {
                    state += Environment.NewLine + "Tạm hết";
                }

                int index = productGrid.Rows.Add(product.Name, product.Category.Name,
                    product.Price.ToString("N0", MenuPreviewCatalog.Vietnamese) + " ₫", state);
                DataGridViewRow row = productGrid.Rows[index];
                row.Tag = product;
                row.Cells[3].Style.ForeColor = product.Active
                    ? Color.FromArgb(40, 91, 65)
                    : Color.FromArgb(109, 96, 88);
                if (product == selected)
                {
                    selectedRow = row;
                }
            }

            productGrid.Visible = filtered.Count != 0;
            emptyState.Visible = filtered.Count == 0;
            resultLabel.Text = filtered.Count + " đồ uống";
            if (selectedRow != null)
            {
                productGrid.CurrentCell = selectedRow.Cells[0];
            }
        }

        private void addButton_Click(object sender, EventArgs e)
        {
            OpenEditor(null);
        }

        private void productGrid_CellContentClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex < 0)
            {
                return;
            }

            var product = (MenuProduct)productGrid.Rows[e.RowIndex].Tag;
            if (e.ColumnIndex == editColumn.Index)
            {
                OpenEditor(product);
            }
            else if (e.ColumnIndex == sizeColumn.Index)
            {
                using (var dialog = new ProductSizesForm(product))
                {
                    dialog.ShowDialog(FindForm());
                }
            }
        }

        private void OpenEditor(MenuProduct selected)
        {
            using (var editor = new ProductEditorForm(catalog, selected))
            {
                if (editor.ShowDialog(FindForm()) != DialogResult.OK)
                {
                    return;
                }

                MenuProduct updated = editor.SavedProduct;
                if (selected == null)
                {
                    catalog.Products.Add(updated);
                }
                else
                {
                    catalog.Products[catalog.Products.IndexOf(selected)] = updated;
                }

                searchInput.Clear();
                statusFilter.SelectedIndex = 0;
                categoryFilter.SelectedIndex = 0;
                RefreshProducts(updated);
            }
        }
    }
}
