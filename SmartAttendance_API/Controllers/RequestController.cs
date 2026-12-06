using Newtonsoft.Json.Linq;
using SmartAttendance_API.Models;
using System;
using System.Linq;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class RequestController : ApiController
    {
        // 📤 Student submits a recheck request
        [HttpPost]
        [Route("api/request/submit")]
        public IHttpActionResult SubmitRequest([FromBody] JObject data)
        {
            if (data == null) return BadRequest("Invalid data");

            int attId = data["AttId"] != null ? Convert.ToInt32(data["AttId"]) : 0;
            string sid = data["Sid"]?.ToString() ?? "";

            if (attId <= 0 || string.IsNullOrWhiteSpace(sid))
                return BadRequest("Invalid data");

            try
            {
                using (var db = new AppDbContext())
                {
                    // Check if request already exists
                    bool exists = db.RecheckRequests.Any(r => r.att_id == attId && r.sid == sid);
                    if (exists) return BadRequest("Request already submitted for this record.");

                    Random rnd = new Random();
                    int newRequestId;
                    do
                    {
                        newRequestId = rnd.Next(10000, 99999);
                    } while (db.RecheckRequests.Any(r => r.request_id == newRequestId));

                    var newReq = new RecheckRequest
                    {
                        request_id = newRequestId,
                        att_id = attId,
                        sid = sid,
                        status = "Pending",
                        request_date = DateTime.Now,
                        is_cleared = false
                    };

                    db.RecheckRequests.Add(newReq);
                    db.SaveChanges();

                    return Ok(new { message = "Request submitted successfully" });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        // 📥 Student gets their own requests
        [HttpGet]
        [Route("api/request/student/{sid}")]
        public IHttpActionResult GetStudentRequests(string sid)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var list = (from r in db.RecheckRequests
                                join a in db.Attendances on r.att_id equals a.att_id
                                join e in db.Enrollments on a.Eid equals e.Eid
                                join s in db.Sections on e.sec_id equals s.sec_id
                                join c in db.Courses on s.course_id equals c.course_id
                                where r.sid == sid
                                select new
                                {
                                    RequestId = r.request_id,
                                    Status = r.status,
                                    RequestDate = r.request_date,
                                    CourseName = c.course_name,
                                    AttDate = a.att_date
                                }).ToList();

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }
    }
}
