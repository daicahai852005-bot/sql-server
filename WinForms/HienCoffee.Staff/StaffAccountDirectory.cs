
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffAccountDirectory
    {
        public static readonly string[] Headers = { "Họ và tên", "Email đăng nhập", "Vai trò", "Trạng thái", "Nguồn tạo", "Ngày tạo" };

        private static readonly KeyValuePair<string, string>[] Roles =
        {
            new KeyValuePair<string, string>("STAFF", "Pha chế / Phục vụ"),
            new KeyValuePair<string, string>("CASHIER", "Thu ngân"),
            new KeyValuePair<string, string>("WAREHOUSE", "Nhân viên kho"),
            new KeyValuePair<string, string>("ACCOUNTANT", "Kế toán"),
            new KeyValuePair<string, string>("MANAGER", "Quản lý ca"),
            new KeyValuePair<string, string>("ADMIN", "Quản trị viên")
        };

        private const string ChooseRole = "Chọn vai trò";

        public static string RoleLabel(string role) =>
            Roles.FirstOrDefault(entry => entry.Key == role).Value ?? role;

        private readonly DataGridView grid;
        private readonly TextBox search = new TextBox { Width = 224, AccessibleName = "Tìm theo tên hoặc email" };
        private readonly ComboBox status = new ComboBox
        {
            DropDownStyle = ComboBoxStyle.DropDownList, Width = 135, AccessibleName = "Trạng thái tài khoản"
        };
        private SqlStaffAccount[] accounts = new SqlStaffAccount[0];

        public StaffAccountDirectory(DataGridView table)
        {
            grid = table;
            grid.Columns[0].FillWeight = 120F;
            grid.Columns[1].FillWeight = 176F;
            grid.Columns[1].MinimumWidth = 244;
            grid.Columns[2].FillWeight = 98F;
            grid.Columns[3].FillWeight = 70F;
            grid.Columns[4].FillWeight = 116F;
            grid.Columns[5].FillWeight = 96F;

            var bar = new FlowLayoutPanel { Dock = DockStyle.Top, Height = 43, Padding = new Padding(0, 2, 0, 1) };
            bar.Controls.Add(new Label { Text = "Tên hoặc email", AutoSize = true, Margin = new Padding(0, 5, 5, 0) });
            bar.Controls.Add(StaffStyle.InputFrame(search));
            status.Items.AddRange(new object[] { "Đang hoạt động", "Đã khóa", "Tất cả" });
            status.SelectedIndex = 0;
            bar.Controls.Add(StaffStyle.InputFrame(status));
            grid.Parent.Controls.Add(bar);
            search.TextChanged += (sender, args) => Render();
            status.SelectedIndexChanged += (sender, args) => Render();
            grid.CurrentCellChanged += (sender, args) => SelectionChanged?.Invoke(this, EventArgs.Empty);
        }

        public event EventHandler SelectionChanged;

        public SqlStaffAccount Selection => grid.CurrentRow?.Tag as SqlStaffAccount;

        public void Bind(SqlStaffAccount[] result)
        {
            accounts = result;
            Render();
        }

        private void Render()
        {
            string previous = Selection?.Id;
            string term = search.Text.Trim();
            grid.Rows.Clear();
            foreach (var item in accounts)
            {
                if ((status.SelectedIndex == 0 && !item.Active) || (status.SelectedIndex == 1 && item.Active)) continue;
                if (term.Length > 0 && item.Name.IndexOf(term, StringComparison.CurrentCultureIgnoreCase) < 0 &&
                    item.Email.IndexOf(term, StringComparison.OrdinalIgnoreCase) < 0) continue;

                string role = RoleLabel(item.Role);
                var row = grid.Rows[grid.Rows.Add(item.Name + (item.Current ? " (Bạn)" : ""), item.Email, role,
                    item.Active ? "Hoạt động" : "Đã khóa", item.Source, SqlDisplay.Date(item.CreatedAt))];
                row.Tag = item;
                row.Cells[1].ToolTipText = item.Email;
                if (item.Id == previous) grid.CurrentCell = row.Cells[0];
            }
            SelectionChanged?.Invoke(this, EventArgs.Empty);
        }

        public static Dictionary<string, object> Edit(IWin32Window owner, SqlStaffAccount account)
        {
            var fields = new List<SampleField>
            {
                new SampleField("Họ và tên", account?.Name ?? "", 120),
                new SampleField("Email đăng nhập", account?.Email ?? "", 254),
                new SampleField("Vai trò", account == null ? ChooseRole : RoleLabel(account.Role))
                {
                    Choices = new[] { ChooseRole }.Concat(Roles.Select(role => role.Value)).ToArray()
                }
            };
            if (account == null) fields.AddRange(PasswordFields());

            Dictionary<string, object> result = null;
            SampleDialogs.Open(owner, new SampleForm(account == null ? "Thêm tài khoản" : "Sửa tài khoản",
                account == null ? "Nhân viên dùng email và mật khẩu này để đăng nhập." :
                    "Đổi email hoặc vai trò sẽ yêu cầu tài khoản đăng nhập lại.")
            {
                Fields = fields.ToArray(), SaveLabel = "Lưu tài khoản",
                Save = input =>
                {
                    var values = input.Fields;
                    if (string.IsNullOrWhiteSpace(values[0]) || string.IsNullOrWhiteSpace(values[1]))
                        return "Nhập họ tên và email đăng nhập.";
                    var role = Roles.FirstOrDefault(entry => entry.Value == values[2]).Key;
                    if (role == null) return "Chọn vai trò cho tài khoản.";
                    if (account == null)
                    {
                        var message = ValidatePassword(values[3], values[4]);
                        if (message != null) return message;
                    }
                    result = new Dictionary<string, object>
                    {
                        ["name"] = values[0], ["email"] = values[1], ["role"] = role
                    };
                    if (account == null) result["password"] = values[3];
                    return null;
                }
            });
            return result;
        }

        public static Dictionary<string, object> ResetPassword(IWin32Window owner, SqlStaffAccount account)
        {
            Dictionary<string, object> result = null;
            SampleDialogs.Open(owner, new SampleForm("Đặt lại mật khẩu", account.Email + " sẽ đăng nhập lại bằng mật khẩu mới.")
            {
                Fields = PasswordFields(), SaveLabel = "Đổi mật khẩu",
                Save = input =>
                {
                    var message = ValidatePassword(input.Fields[0], input.Fields[1]);
                    if (message != null) return message;
                    result = new Dictionary<string, object> { ["password"] = input.Fields[0] };
                    return null;
                }
            });
            return result;
        }

        private static SampleField[] PasswordFields() => new[]
        {
            new SampleField("Mật khẩu (12–128 ký tự)", length: 128) { Password = true },
            new SampleField("Nhập lại mật khẩu", length: 128) { Password = true }
        };

        private static string ValidatePassword(string password, string confirmation)
        {
            if (password.Length < 12 || password.Length > 128 || string.IsNullOrWhiteSpace(password))
                return "Mật khẩu cần có từ 12 đến 128 ký tự.";
            return password == confirmation ? null : "Hai mật khẩu chưa khớp.";
        }
    }

    internal sealed class SqlStaffAccount
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string Email { get; set; }
        public string Role { get; set; }
        public bool Active { get; set; }
        public string CreatedAt { get; set; }
        public string Revision { get; set; }
        public string Source { get; set; }
        public bool Current { get; set; }
    }

    internal sealed class SqlStaffAccountChange
    {
        public bool Reauthenticate { get; set; }
    }
}
