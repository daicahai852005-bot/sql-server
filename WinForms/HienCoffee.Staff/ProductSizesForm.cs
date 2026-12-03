using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class ProductSizesForm : Form
    {
        public ProductSizesForm()
        {
            InitializeComponent();
        }

        internal ProductSizesForm(MenuProduct product) : this()
        {
            titleLabel.Text = "Kích cỡ · " + product.Name;
            sizesView.BindOptions(product.Sizes, true);
        }
    }
}
