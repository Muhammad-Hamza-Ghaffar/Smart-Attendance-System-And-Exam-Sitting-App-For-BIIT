using SmartAttendance_API.Models;
using System;
using System.Linq;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class SessionController : ApiController
    {
        [HttpGet]
        [Route("api/sessions")]
        public IHttpActionResult GetSessions()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var list = db.Sessions
                                 .OrderBy(s => s.session_id)
                                 .ToList()
                                 .Select(s => new Session
                                 {
                                     SessionId = s.session_id,
                                     SessionName = s.session_name
                                 })
                                 .ToList();

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpPost]
        [Route("api/sessions")]
        public IHttpActionResult AddSession([FromBody] Session session)
        {
            if (session == null || string.IsNullOrWhiteSpace(session.SessionName))
                return BadRequest("Invalid session data");

            try
            {
                using (var db = new AppDbContext())
                {
                    string name = session.SessionName.Trim();
                    var existing = db.Sessions.FirstOrDefault(s => s.session_name.ToLower() == name.ToLower());
                    if (existing != null)
                    {
                        return Ok(new { SessionId = existing.session_id, SessionName = existing.session_name });
                    }

                    int newId = (db.Sessions.Select(s => (int?)s.session_id).Max() ?? 0) + 1;
                    var newSession = new Session
                    {
                        session_id = newId,
                        session_name = name
                    };
                    db.Sessions.Add(newSession);
                    db.SaveChanges();

                    return Ok(new { SessionId = newId, SessionName = name });
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }
    }
}
