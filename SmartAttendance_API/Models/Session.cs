using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Session")]
    public class Session
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int session_id { get; set; }

        [Required]
        [StringLength(50)]
        public string session_name { get; set; }

        [Column(TypeName = "date")]
        public DateTime? start_date { get; set; }

        [NotMapped]
        public int SessionId
        {
            get { return session_id; }
            set { session_id = value; }
        }

        [NotMapped]
        public string SessionName
        {
            get { return session_name; }
            set { session_name = value; }
        }
    }
}
