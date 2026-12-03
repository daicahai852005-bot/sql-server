using System;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class LoginForm : Form
    {
        public LoginForm()
        {
            InitializeComponent();
        }

        internal SqlStaffClient Authenticated { get; private set; }

        private async void signInButton_Click(object sender, EventArgs e)
        {
            if (string.IsNullOrWhiteSpace(emailInput.Text))
            {
                statusLabel.Text = "Vui lòng nhập email công việc.";
                emailInput.Focus();
                return;
            }

            if (passwordInput.TextLength == 0)
            {
                statusLabel.Text = "Vui lòng nhập mật khẩu.";
                passwordInput.Focus();
                return;
            }

            var password = passwordInput.Text;
            passwordInput.Clear();
            signInButton.Enabled = previewButton.Enabled = false;
            statusLabel.Text = "Đang xác thực…";
            SqlStaffClient pending = null;
            try
            {
                pending = new SqlStaffClient();
                await pending.SignIn(emailInput.Text.Trim(), password);
                if (IsDisposed) return;
                Authenticated = pending;
                pending = null;
                DialogResult = DialogResult.OK;
            }
            catch (InvalidOperationException issue) { if (!IsDisposed) statusLabel.Text = issue.Message; }
            catch (HttpRequestException) { if (!IsDisposed) statusLabel.Text = "Chưa kết nối được web bản sao."; }
            catch (TaskCanceledException) { if (!IsDisposed) statusLabel.Text = "API chưa phản hồi. Hãy kiểm tra web bản sao."; }
            finally
            {
                pending?.Dispose();
                if (!IsDisposed) signInButton.Enabled = previewButton.Enabled = true;
            }
        }
    }
}
