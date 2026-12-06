using Newtonsoft.Json.Linq;
using SmartAttendance_API.Models;
using System;
using System.Linq;
using System.Net;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class AuthController : ApiController
    {
        // 🔑 LOGIN API
        [HttpPost]
        [Route("api/auth/login")]
        public IHttpActionResult Login([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid login data");

            string email = data["Email"]?.ToString()?.Trim() ?? "";
            string password = data["Password"]?.ToString()?.Trim() ?? "";
            string role = data["Role"]?.ToString()?.Trim() ?? "";

            try
            {
                using (var db = new AppDbContext())
                {
                    object idVal = null;
                    string nameVal = null;
                    string emailVal = null;
                    string storedPassword = null;

                    string lowerRole = role.ToLowerInvariant();
                    string lowerEmail = email.ToLowerInvariant();

                    switch (lowerRole)
                    {
                        case "student":
                            var student = db.Students.FirstOrDefault(s => s.Email.ToLower() == lowerEmail);
                            if (student == null) return Ok(new { message = "EMAIL NOT FOUND" });
                            idVal = student.sid;
                            nameVal = student.Name;
                            emailVal = student.Email;
                            storedPassword = student.password?.Trim() ?? "";
                            break;

                        case "teacher":
                            var teacher = db.Teachers.FirstOrDefault(t => t.Email.ToLower() == lowerEmail);
                            if (teacher == null) return Ok(new { message = "EMAIL NOT FOUND" });
                            idVal = teacher.Tid;
                            nameVal = teacher.Name;
                            emailVal = teacher.Email;
                            storedPassword = teacher.password?.Trim() ?? "";
                            break;

                        case "admin":
                            var admin = db.Admins.FirstOrDefault(a => a.Email.ToLower() == lowerEmail);
                            if (admin == null) return Ok(new { message = "EMAIL NOT FOUND" });
                            idVal = admin.admin_id;
                            nameVal = admin.Name;
                            emailVal = admin.Email;
                            storedPassword = admin.password?.Trim() ?? "";
                            break;

                        default:
                            return BadRequest("Invalid role");
                    }

                    if (storedPassword != password)
                        return Content(HttpStatusCode.Unauthorized, new { message = "Wrong Password" });

                    return Ok(new
                    {
                        message = "Login successful",
                        user = new
                        {
                            id = idVal,
                            name = nameVal,
                            email = emailVal,
                            role = role
                        }
                    });
                }
            }
            catch (Exception ex)
            {
                return Ok(new { message = "SERVER ERROR: " + ex.Message + (ex.InnerException != null ? " | Inner: " + ex.InnerException.Message : "") });
            }
        }

        // 📝 REGISTER API
        [HttpPost]
        [Route("api/auth/register")]
        public IHttpActionResult Register([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid register data");

            string name = data["Name"]?.ToString()?.Trim() ?? "";
            string email = data["Email"]?.ToString()?.Trim() ?? "";
            string password = data["Password"]?.ToString()?.Trim() ?? "";
            string role = data["Role"]?.ToString()?.Trim() ?? "";

            try
            {
                using (var db = new AppDbContext())
                {
                    Random rnd = new Random();
                    string lowerRole = role.ToLowerInvariant();
                    string lowerEmail = email.ToLowerInvariant();

                    switch (lowerRole)
                    {
                        case "student":
                            if (db.Students.Any(s => s.Email.ToLower() == lowerEmail))
                            {
                                return BadRequest("Student with this email already exists");
                            }
                            string yearStr = DateTime.Now.Year.ToString().Substring(2, 2);
                            string sidVal;
                            do
                            {
                                sidVal = $"{yearStr}-Arid-{rnd.Next(1000, 9999)}";
                            } while (db.Students.Any(s => s.sid == sidVal));

                            db.Students.Add(new Student
                            {
                                sid = sidVal,
                                Name = name,
                                Email = email,
                                password = password
                            });
                            break;

                        case "teacher":
                            if (db.Teachers.Any(t => t.Email.ToLower() == lowerEmail))
                            {
                                return BadRequest("Teacher with this email already exists");
                            }
                            int newTid = (db.Teachers.Select(t => (int?)t.Tid).Max() ?? 1000) + 1;
                            db.Teachers.Add(new Teacher
                            {
                                Tid = newTid,
                                Name = name,
                                Email = email,
                                password = password
                            });
                            break;

                        case "admin":
                            if (db.Admins.Any(a => a.Email.ToLower() == lowerEmail))
                            {
                                return BadRequest("Admin with this email already exists");
                            }
                            int newAdminId = (db.Admins.Select(a => (int?)a.admin_id).Max() ?? 1) + 1;
                            db.Admins.Add(new Admin
                            {
                                admin_id = newAdminId,
                                Name = name,
                                Email = email,
                                password = password
                            });
                            break;

                        default:
                            return BadRequest("Invalid role");
                    }

                    db.SaveChanges();
                    return Ok(new { message = "User registered successfully" });
                }
            }
            catch (Exception ex)
            {
                return Ok(new { message = "SERVER ERROR: " + ex.Message + (ex.InnerException != null ? " | Inner: " + ex.InnerException.Message : "") });
            }
        }

        // 🔑 FORGOT PASSWORD API
        [HttpPost]
        [Route("api/auth/forgot-password")]
        public IHttpActionResult ForgotPassword([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid request");

            string email = data["Email"]?.ToString()?.Trim() ?? "";
            string role = data["Role"]?.ToString()?.Trim() ?? "";
            string newPassword = data["NewPassword"]?.ToString()?.Trim() ?? "";

            if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(role) || string.IsNullOrWhiteSpace(newPassword))
            {
                return BadRequest("Email, Role, and New Password are required.");
            }

            try
            {
                using (var db = new AppDbContext())
                {
                    string lowerRole = role.ToLowerInvariant();
                    string lowerEmail = email.ToLowerInvariant();

                    switch (lowerRole)
                    {
                        case "student":
                            var student = db.Students.FirstOrDefault(s => s.Email.ToLower() == lowerEmail);
                            if (student == null)
                            {
                                return Content(HttpStatusCode.NotFound, new { message = $"No {role} account found with email '{email}'." });
                            }
                            student.password = newPassword;
                            break;

                        case "teacher":
                            var teacher = db.Teachers.FirstOrDefault(t => t.Email.ToLower() == lowerEmail);
                            if (teacher == null)
                            {
                                return Content(HttpStatusCode.NotFound, new { message = $"No {role} account found with email '{email}'." });
                            }
                            teacher.password = newPassword;
                            break;

                        case "admin":
                            var admin = db.Admins.FirstOrDefault(a => a.Email.ToLower() == lowerEmail);
                            if (admin == null)
                            {
                                return Content(HttpStatusCode.NotFound, new { message = $"No {role} account found with email '{email}'." });
                            }
                            admin.password = newPassword;
                            break;

                        default:
                            return BadRequest("Invalid role");
                    }

                    db.SaveChanges();
                    return Ok(new { message = "Password reset successfully. You can now sign in with your new password." });
                }
            }
            catch (Exception ex)
            {
                return Ok(new { message = "SERVER ERROR: " + ex.Message });
            }
        }
    }
}
