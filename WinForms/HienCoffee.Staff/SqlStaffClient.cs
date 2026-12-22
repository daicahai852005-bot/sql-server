
using System;
using System.Globalization;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace HienCoffee.Staff
{
    internal sealed class SqlPage<T>
    {
        public string Payload { get; }
        public T Data { get; }

        public SqlPage(string payload, T data)
        {
            Payload = payload;
            Data = data;
        }
    }

    internal sealed class SqlStaffClient : IDisposable
    {
        private readonly HttpClient client;
        private string token;

        public SqlStaffClient()
        {
            var rawAddress = Environment.GetEnvironmentVariable("HIEN_STAFF_API") ?? "http://127.0.0.1:3100/";
            if (!Uri.TryCreate(rawAddress, UriKind.Absolute, out Uri address) ||
                (address.Scheme != "https" && (address.Scheme != "http" || !address.IsLoopback)) ||
                !string.IsNullOrEmpty(address.UserInfo) || !string.IsNullOrEmpty(address.Query) ||
                !string.IsNullOrEmpty(address.Fragment) || address.AbsolutePath != "/")
            {
                throw new InvalidOperationException("HIEN_STAFF_API phải là địa chỉ HTTPS hoặc HTTP trên máy này.");
            }

            client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false })
            {
                BaseAddress = address,
                Timeout = TimeSpan.FromSeconds(12)
            };
        }

        public StaffLogin Staff { get; private set; }

        public async Task SignIn(string email, string password)
        {
            Staff = await Send<StaffLogin>(HttpMethod.Post, "login", new { email, password });
            token = Staff.Token;
        }

        public async Task SignOut()
        {
            await Post<object>("logout", new { });
            token = null;
        }

        public Task<T> Get<T>(string path, CancellationToken cancellation = default) =>
            Send<T>(HttpMethod.Get, path, null, cancellation);

        public event Action DataWritten;
        public event Action SessionExpired;

        public async Task<T> Post<T>(string path, object body)
        {
            var result = await Send<T>(HttpMethod.Post, path, body);
            DataWritten?.Invoke();
            return result;
        }

        // Compare the entire response, including non-display fields used by edit dialogs.
        public async Task<SqlPage<T>> GetPage<T>(string path, string previous, CancellationToken cancellation)
        {
            var payload = await ReadPayload(HttpMethod.Get, path, null, cancellation).ConfigureAwait(false);
            if (payload == previous) return null;
            return new SqlPage<T>(payload, ReadData<T>(payload));
        }

        private async Task<T> Send<T>(HttpMethod method, string path, object body, CancellationToken cancellation = default)
        {
            var payload = await ReadPayload(method, path, body, cancellation).ConfigureAwait(false);
            return ReadData<T>(payload);
        }

        private static T ReadData<T>(string payload)
        {
            // Full stock histories can exceed JavaScriptSerializer's default 2 MB limit.
            var json = new JavaScriptSerializer { MaxJsonLength = payload.Length };
            return json.Deserialize<SuccessResponse<T>>(payload).Data;
        }

        private async Task<string> ReadPayload(HttpMethod method, string path, object body, CancellationToken cancellation)
        {
            var json = new JavaScriptSerializer();
            using (var request = new HttpRequestMessage(method, "api/staff-sql/" + path))
            {
                if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                if (body != null) request.Content = new StringContent(json.Serialize(body), Encoding.UTF8, "application/json");

                using (var response = await client.SendAsync(request, cancellation).ConfigureAwait(false))
                {
                    if (response.StatusCode == System.Net.HttpStatusCode.Unauthorized &&
                        request.Headers.Authorization != null && Interlocked.Exchange(ref token, null) != null)
                        SessionExpired?.Invoke();
                    var payload = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                    cancellation.ThrowIfCancellationRequested();
                    if (!response.IsSuccessStatusCode)
                    {
                        string message = null;
                        try { message = json.Deserialize<FailedResponse>(payload)?.Error?.Message; }
                        catch (ArgumentException) { }
                        throw new InvalidOperationException(message ?? "API trả kết quả " + (int)response.StatusCode + ".");
                    }
                    return payload;
                }
            }
        }

        public void Dispose() => client.Dispose();

        private sealed class SuccessResponse<T> { public T Data { get; set; } }
        private sealed class FailedResponse { public ApiError Error { get; set; } }
        private sealed class ApiError { public string Message { get; set; } }
    }

    internal sealed class StaffLogin
    {
        public string Token { get; set; }
        public string Name { get; set; }
        public string Role { get; set; }
        public string[] Sections { get; set; }
    }

    internal sealed class SqlTable
    {
        public string Id { get; set; }
        public string Code { get; set; }
        public bool Active { get; set; }
        public string SessionId { get; set; }
        public string SessionStatus { get; set; }
        public string ExpiresAt { get; set; }
        public int PendingOrders { get; set; }
        public int ActiveOrders { get; set; }
        public int CompletedOrders { get; set; }
    }

    internal sealed class SqlQr
    {
        public string Code { get; set; }
        public string Url { get; set; }
        public string ExpiresAt { get; set; }
    }

    internal sealed class SqlOrderRow
    {
        public string Id { get; set; }
        public string Code { get; set; }
        public string Table { get; set; }
        public string Status { get; set; }
        public string Total { get; set; }
        public string PaymentStatus { get; set; }
        public string CreatedAt { get; set; }
        public bool CashRequested { get; set; }
        public int Quantity { get; set; }
        public bool SimulatedPayment { get; set; }
        public SqlLine[] Lines { get; set; }
        public SqlOrderPayment Payment { get; set; }
        public SqlOrderStep[] Timeline { get; set; }
        public SqlInvoice Invoice { get; set; }
    }

    internal sealed class SqlOrderPayment
    {
        public bool CashRequested { get; set; }
        public bool PayOsPending { get; set; }
        public SqlPaymentEntry[] Entries { get; set; }
    }

    internal sealed class SqlPaymentEntry
    {
        public string Kind { get; set; }
        public string Method { get; set; }
        public string Status { get; set; }
        public string Amount { get; set; }
        public string Voucher { get; set; }
    }

    internal sealed class SqlOrderStep
    {
        public string Status { get; set; }
        public string At { get; set; }
        public bool Expired { get; set; }
    }

    internal sealed class SqlInvoice
    {
        public string Code { get; set; }
        public string Total { get; set; }
        public string IssuedAt { get; set; }
    }

    internal sealed class SqlLine
    {
        public string Name { get; set; }
        public string Variant { get; set; }
        public string Sugar { get; set; }
        public string Ice { get; set; }
        public string Note { get; set; }
        public string LineTotal { get; set; }
        public int Quantity { get; set; }
        public SqlTopping[] Toppings { get; set; }
    }

    internal sealed class SqlTopping
    {
        public string Name { get; set; }
        public int Quantity { get; set; }
    }

    internal sealed class SqlDisplayPage
    {
        public string[] Columns { get; set; }
        public string[][] Values { get; set; }
    }

    internal static class SqlDisplay
    {
        public static string Amount(string amount) => long.TryParse(amount, NumberStyles.Integer, CultureInfo.InvariantCulture, out long result)
            ? result.ToString("N0", PreviewOrder.Vietnamese) + " ₫" : "—";

        public static DateTime VietnamDate(string value)
        {
            if (!DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out DateTimeOffset parsed))
                return DateTime.MinValue;
            return parsed.ToOffset(TimeSpan.FromHours(7)).DateTime;
        }

        public static string Date(string value) => string.IsNullOrEmpty(value) || VietnamDate(value) == DateTime.MinValue
            ? "—" : VietnamDate(value).ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese);
    }
}
